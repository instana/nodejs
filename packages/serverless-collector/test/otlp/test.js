/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const expect = require('chai').expect;
const path = require('path');

const Control = require('../Control');
const config = require('@_local/core/test/config');
const retry = require('@_local/core/test/test_util/retry');
const delay = require('@_local/core/test/test_util/delay');

const containerAppPath = path.join(__dirname, '../using_api/app');
const instanaAgentKey = 'serverless-collector-dummy-key';

const SPAN_KIND_SERVER = 2;

describe('[serverless-collector] exporting via OTLP', function () {
  this.timeout(config.getTestTimeout());
  this.slow(config.getTestTimeout() / 2);

  describe('when an OTLP endpoint is configured', function () {
    let control;

    before(async () => {
      control = new Control({
        containerAppPath,
        instanaAgentKey,
        otlp: true,
        startDownstreamDummy: false,
        startBackend: true
      });

      await control.start();
    });

    beforeEach(async () => {
      await control.reset();
      await control.resetBackend();
    });

    after(async () => {
      await control.stop();
    });

    it('should send the spans to the OTLP endpoint and not to the Instana serverless acceptor', async () => {
      const response = await control.sendRequest({ method: 'GET', path: '/' });

      expect(response.message).to.equal('Hello from Serverless Collector App!');
      expect(response.currentSpanConstructor).to.equal('SpanHandle');

      const requests = await retry(async () => {
        const received = await control.getOtlp('traces');
        const spans = flattenSpans(received);
        expect(spans.length).to.be.at.least(2);
        return received;
      });

      const spans = flattenSpans(requests);
      const entry = spans.find(span => span.kind === SPAN_KIND_SERVER);
      expect(entry.traceId).to.match(/^[0-9a-f]{32}$/);
      expect(entry.spanId).to.match(/^[0-9a-f]{16}$/);
      expect(entry.parentSpanId).to.not.exist;

      const exit = spans.find(span => span.parentSpanId === entry.spanId);
      expect(exit, 'exit span').to.exist;
      expect(exit.traceId).to.equal(entry.traceId);


      requests.forEach(request => {
        expect(request.headers['x-instana-key']).to.equal(instanaAgentKey);
        expect(request.headers['content-type']).to.contain('application/json');
      });

    
      expect(await control.getSpans()).to.be.empty;
      expect(await control.getRawBundles()).to.be.empty;
      expect(await control.getRawSpanArrays()).to.be.empty;
    });

    it('should not send metrics', async () => {
      await control.sendRequest({ method: 'GET', path: '/' });
      await retry(async () => {
        expect(flattenSpans(await control.getOtlp('traces'))).to.not.be.empty;
      });
      await delay(1000);

      expect(await control.getMetrics()).to.be.empty;
      expect(await control.getRawMetrics()).to.be.empty;
    });
  });

  describe('when OTLP is enabled but no endpoint is configured', function () {
    let control;

    before(async () => {
      control = new Control({
        containerAppPath,
        instanaAgentKey,
        otlp: 'no-endpoint',
        startDownstreamDummy: false,
        startBackend: true,
        serverlessUninitialized: true
      });

      await control.start();
    });

    beforeEach(async () => {
      await control.reset();
      await control.resetBackend();
    });

    after(async () => {
      await control.stop();
    });

    it('should provide a no-op API and not send any data', async () => {
      const response = await control.sendRequest({ method: 'GET', path: '/' });

      expect(response.message).to.equal('Hello from Serverless Collector App!');
      expect(response.currentSpanConstructor).to.equal('NoopSpanHandle');

      await delay(1000);

      expect(await control.getOtlp('traces')).to.be.empty;
      expect(await control.getOtlp('logs')).to.be.empty;
      expect(await control.getSpans()).to.be.empty;
    });
  });
});

function flattenSpans(requests) {
  return requests.flatMap(request =>
    (request.body.resourceSpans || []).flatMap(resourceSpan =>
      (resourceSpan.scopeSpans || []).flatMap(scopeSpan => scopeSpan.spans || [])
    )
  );
}
