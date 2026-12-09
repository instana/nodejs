/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const { expect } = require('chai');
const sinon = require('sinon');
const dispatcher = require('../src/dispatcher');
const testUtils = require('./test_util');

describe('dispatcher', () => {
  let connection;

  function init(otlpEnabled, otlpOptions = {}, processIdentityProvider = { pid: 4711 }) {
    const config = {
      logger: testUtils.createFakeLogger(),
      tracing: { otlp: { enabled: otlpEnabled, port: 4318, ...otlpOptions } }
    };
    dispatcher.init(config, connection, processIdentityProvider);
  }

  function createSpan(overrides = {}) {
    return {
      t: '1234567803',
      s: '1234567892',
      p: '1234567891',
      n: 'node.http.server',
      k: 1,
      f: { e: '45543', h: 'localhost' },
      ts: Date.now(),
      d: 25,
      ec: 0,
      data: { http: { operation: 'GET', url: '/orders', status: 200 } },
      ...overrides
    };
  }

  function createLogSpan(overrides = {}) {
    return createSpan({
      n: 'log.pino',
      k: 2,
      data: { log: { message: 'Example log record', level: 'info' } },
      ...overrides
    });
  }

  beforeEach(() => {
    connection = {
      sendBundle: sinon.stub().callsFake((_bundle, _finalLambdaRequest, cb) => cb()),
      sendSpans: sinon.stub().callsFake(options => options.cb()),
      sendLogs: sinon.stub().callsFake(options => options.cb()),
      sendMetrics: sinon.stub().callsFake(options => options.cb()),
      sendEvent: sinon.stub().callsFake((_event, cb) => cb())
    };
  });

  describe('instana format', () => {
    beforeEach(() => init(false));

    it('should transform the spans and send the Lambda bundle in one request with the final-request flag', done => {
      const bundle = { spans: [createSpan(), createSpan({ t: undefined })], metrics: { plugins: [] } };

      dispatcher.exportBundle(bundle, true, error => {
        expect(error).to.not.exist;
        expect(connection.sendBundle.calledOnce).to.be.true;
        const [sentBundle, finalLambdaRequest] = connection.sendBundle.getCall(0).args;
        expect(sentBundle.metrics).to.equal(bundle.metrics);
        expect(sentBundle.spans).to.be.an('array').with.lengthOf(1);
        expect(sentBundle.spans[0]).to.have.property('t');
        expect(finalLambdaRequest).to.be.true;
        done();
      });
    });

    it('should send a Lambda bundle without metrics, e.g. on a Lambda timeout', done => {
      const bundle = { spans: [createSpan()], metrics: {} };

      dispatcher.exportBundle(bundle, true, error => {
        expect(error).to.not.exist;
        const [sentBundle] = connection.sendBundle.getCall(0).args;
        expect(sentBundle.spans).to.have.lengthOf(1);
        expect(sentBundle.metrics).to.deep.equal({});
        done();
      });
    });

    it('should not modify the bundle passed to exportBundle', done => {
      const spans = [createSpan()];
      const bundle = { spans, metrics: { plugins: [] } };

      dispatcher.exportBundle(bundle, false, () => {
        expect(bundle.spans).to.equal(spans);
        expect(connection.sendBundle.getCall(0).args[0]).to.not.equal(bundle);
        expect(connection.sendBundle.getCall(0).args[1]).to.be.false;
        done();
      });
    });

    it('should not use sendSpans, sendLogs or sendMetrics for the Lambda bundle', done => {
      dispatcher.exportBundle({ spans: [createSpan()], metrics: { plugins: [] } }, true, () => {
        expect(connection.sendSpans.called).to.be.false;
        expect(connection.sendLogs.called).to.be.false;
        expect(connection.sendMetrics.called).to.be.false;
        done();
      });
    });

    it('should report an error if the connection has no sendBundle', done => {
      delete connection.sendBundle;

      dispatcher.exportBundle({ spans: [createSpan()], metrics: {} }, true, error => {
        expect(error.message).to.equal('Configured downstreamConnection has no function "sendBundle".');
        done();
      });
    });

    it('should hand the error of sendBundle to the callback', done => {
      connection.sendBundle.callsFake((_bundle, _finalLambdaRequest, cb) => cb(new Error('bundle failed')));

      dispatcher.exportBundle({ spans: [createSpan()], metrics: {} }, true, error => {
        expect(error.message).to.equal('bundle failed');
        done();
      });
    });

    it('should send spans in Instana format with the current PID-derived target', done => {
      dispatcher.exportSpans([createSpan()], (error, failedSpans) => {
        expect(error).to.not.exist;
        expect(failedSpans).to.deep.equal([]);
        expect(connection.sendSpans.calledOnce).to.be.true;
        expect(connection.sendSpans.getCall(0).args[0].target).to.deep.equal({
          path: '/com.instana.plugin.nodejs/traces.4711'
        });
        expect(connection.sendSpans.getCall(0).args[0].spans).to.be.an('array').with.lengthOf(1);
        expect(connection.sendLogs.called).to.be.false;
        done();
      });
    });

    it('should omit collector-specific targets when no PID is available', done => {
      init(false, {}, {});

      dispatcher.exportSpans([createSpan()], () => {
        expect(connection.sendSpans.getCall(0).args[0].target).to.not.exist;
        done();
      });
    });

    it('should resolve the Instana target when exporting', done => {
      const processIdentityProvider = { pid: 1 };
      init(false, {}, processIdentityProvider);
      processIdentityProvider.pid = 2;

      dispatcher.exportSpans([createSpan()], () => {
        expect(connection.sendSpans.getCall(0).args[0].target).to.deep.equal({
          path: '/com.instana.plugin.nodejs/traces.2'
        });
        done();
      });
    });

    it('should drop spans without trace ID when transforming', () => {
      expect(dispatcher.transformSpans([createSpan({ t: undefined })])).to.have.lengthOf(0);
    });

    it('should hand back all spans on failure', done => {
      const spans = [createSpan()];
      connection.sendSpans.callsFake(options => options.cb(new Error('nope')));

      dispatcher.exportSpans(spans, (error, failedSpans) => {
        expect(error.message).to.equal('nope');
        expect(failedSpans).to.equal(spans);
        done();
      });
    });
  });

  describe('otlp format', () => {
    beforeEach(() => init(true));

    describe('Lambda bundle', () => {
      const metrics = { plugins: [{ data: { pid: 1, name: 'test-app' } }] };

      function createBundle(spans, bundleMetrics = metrics) {
        return { spans, metrics: bundleMetrics };
      }

      it('should split the Lambda bundle into traces and logs when OTLP is enabled', done => {
        const bundle = createBundle([createSpan(), createLogSpan({ s: '1234567893' })]);

        dispatcher.exportBundle(bundle, true, error => {
          expect(error).to.not.exist;
          expect(connection.sendBundle.called).to.be.false;
          expect(connection.sendSpans.calledOnce).to.be.true;
          expect(connection.sendLogs.calledOnce).to.be.true;
          expect(connection.sendSpans.getCall(0).args[0].spans).to.have.property('resourceSpans');
          expect(connection.sendLogs.getCall(0).args[0].logs).to.have.property('resourceLogs');
          done();
        });
      });

      it('should not export the Lambda metrics via OTLP yet', done => {
        dispatcher.exportBundle(createBundle([createSpan()]), true, error => {
          expect(error).to.not.exist;
          expect(connection.sendSpans.calledOnce).to.be.true;
          expect(connection.sendMetrics.called).to.be.false;
          done();
        });
      });

      it('should report an error of any signal when exporting a Lambda bundle', done => {
        connection.sendSpans.callsFake(options => options.cb(new Error('traces failed')));

        dispatcher.exportBundle(createBundle([createSpan()]), true, error => {
          expect(error.message).to.equal('traces failed');
          done();
        });
      });

      it('should tell the connection where to deliver traces and logs', done => {
        const bundle = createBundle([createSpan(), createLogSpan({ s: '1234567893' })]);

        dispatcher.exportBundle(bundle, true, () => {
          expect(connection.sendSpans.getCall(0).args[0].target).to.deep.include({ path: '/v1/traces', port: 4318 });
          expect(connection.sendLogs.getCall(0).args[0].target).to.deep.include({ path: '/v1/logs', port: 4318 });
          done();
        });
      });

      it('should pass the configured endpoint url and headers to the connection', done => {
        init(true, { endpoint: 'https://otlp.example.com/', headers: { 'x-api-key': 'k' } });
        const bundle = createBundle([createSpan(), createLogSpan({ s: '1234567893' })]);

        dispatcher.exportBundle(bundle, true, () => {
          expect(connection.sendSpans.getCall(0).args[0].target.url).to.equal('https://otlp.example.com/v1/traces');
          expect(connection.sendLogs.getCall(0).args[0].target.url).to.equal('https://otlp.example.com/v1/logs');
          done();
        });
      });

      it('should not call sendSpans if the bundle has only log spans', done => {
        dispatcher.exportBundle(createBundle([createLogSpan()]), true, error => {
          expect(error).to.not.exist;
          expect(connection.sendSpans.called).to.be.false;
          expect(connection.sendLogs.calledOnce).to.be.true;
          done();
        });
      });

      it('should not call sendLogs if the bundle has no log spans', done => {
        dispatcher.exportBundle(createBundle([createSpan()]), true, error => {
          expect(error).to.not.exist;
          expect(connection.sendLogs.called).to.be.false;
          expect(connection.sendSpans.calledOnce).to.be.true;
          done();
        });
      });

      it('should drop log spans and still send the rest if the connection has no sendLogs', done => {
        delete connection.sendLogs;

        dispatcher.exportBundle(createBundle([createSpan(), createLogSpan({ s: '1234567893' })]), true, error => {
          expect(error).to.not.exist;
          expect(connection.sendSpans.calledOnce).to.be.true;
          done();
        });
      });

      it('should call back without sending anything if the bundle is empty', done => {
        dispatcher.exportBundle(createBundle([], {}), true, error => {
          expect(error).to.not.exist;
          expect(connection.sendSpans.called).to.be.false;
          expect(connection.sendLogs.called).to.be.false;
          expect(connection.sendMetrics.called).to.be.false;
          expect(connection.sendBundle.called).to.be.false;
          done();
        });
      });

      it('should call back exactly once with the first error when both signals fail', done => {
        const callback = sinon.spy();
        connection.sendSpans.callsFake(options => options.cb(new Error('traces failed')));
        connection.sendLogs.callsFake(options => options.cb(new Error('logs failed')));

        dispatcher.exportBundle(createBundle([createSpan(), createLogSpan({ s: '1234567893' })]), true, error => {
          callback(error);
          expect(callback.calledOnce).to.be.true;
          expect(error.message).to.equal('traces failed');
          done();
        });
      });

      it('should report an error of a signal without losing the other signal', done => {
        connection.sendLogs.callsFake(options => options.cb(new Error('logs failed')));

        dispatcher.exportBundle(createBundle([createSpan(), createLogSpan({ s: '1234567893' })]), true, error => {
          expect(error.message).to.equal('logs failed');
          expect(connection.sendSpans.calledOnce).to.be.true;
          done();
        });
      });

      it('should send the log spans as OTLP log records', done => {
        dispatcher.exportBundle(createBundle([createLogSpan()]), true, () => {
          const { logs } = connection.sendLogs.getCall(0).args[0];
          expect(logs.resourceLogs[0].scopeLogs[0].logRecords).to.have.lengthOf(1);
          done();
        });
      });

      it('should call back once both signals have completed, also when they complete asynchronously', done => {
        const completed = [];
        const completeLater = (name, delay) => options =>
          setTimeout(() => {
            completed.push(name);
            options.cb();
          }, delay);
        connection.sendSpans.callsFake(completeLater('traces', 20));
        connection.sendLogs.callsFake(completeLater('logs', 10));

        dispatcher.exportBundle(createBundle([createSpan(), createLogSpan({ s: '1234567893' })]), true, error => {
          expect(error).to.not.exist;
          expect(completed).to.have.members(['traces', 'logs']);
          done();
        });
      });
    });

    it('should split trace and log spans and send them as separate signals', done => {
      dispatcher.exportSpans([createSpan(), createLogSpan({ s: '1234567893' })], error => {
        expect(error).to.not.exist;
        expect(connection.sendSpans.calledOnce).to.be.true;
        expect(connection.sendLogs.calledOnce).to.be.true;
        expect(connection.sendSpans.getCall(0).args[0].spans).to.have.property('resourceSpans');
        expect(connection.sendLogs.getCall(0).args[0].logs).to.have.property('resourceLogs');
        done();
      });
    });

    it('should tell the connection where to deliver traces and logs', done => {
      dispatcher.exportSpans([createSpan(), createLogSpan({ s: '1234567893' })], () => {
        expect(connection.sendSpans.getCall(0).args[0].target).to.deep.include({ path: '/v1/traces', port: 4318 });
        expect(connection.sendLogs.getCall(0).args[0].target).to.deep.include({ path: '/v1/logs', port: 4318 });
        done();
      });
    });

    it('should pass the configured endpoint url and headers to the connection', done => {
      init(true, { endpoint: 'https://otlp.example.com/', headers: { 'x-api-key': 'k' } });

      dispatcher.exportSpans([createSpan(), createLogSpan({ s: '1234567893' })], () => {
        expect(connection.sendSpans.getCall(0).args[0].target).to.deep.equal({
          path: '/v1/traces',
          port: 4318,
          url: 'https://otlp.example.com/v1/traces',
          headers: { 'x-api-key': 'k' }
        });
        expect(connection.sendLogs.getCall(0).args[0].target.url).to.equal('https://otlp.example.com/v1/logs');
        done();
      });
    });

    it('should not call sendSpans if there are only log spans', done => {
      dispatcher.exportSpans([createLogSpan()], () => {
        expect(connection.sendSpans.called).to.be.false;
        expect(connection.sendLogs.calledOnce).to.be.true;
        done();
      });
    });

    it('should not call sendLogs if there are no log spans', done => {
      dispatcher.exportSpans([createSpan()], () => {
        expect(connection.sendLogs.called).to.be.false;
        done();
      });
    });

    it('should only hand back the spans of the signal that failed', done => {
      const traceSpan = createSpan();
      const logSpan = createLogSpan({ s: '1234567893' });
      connection.sendLogs.callsFake(options => options.cb(new Error('logs failed')));

      dispatcher.exportSpans([traceSpan, logSpan], (error, failedSpans) => {
        expect(error.message).to.equal('logs failed');
        expect(failedSpans).to.deep.equal([logSpan]);
        done();
      });
    });

    it('should call back exactly once when both signals fail', done => {
      const callback = sinon.spy();
      connection.sendSpans.callsFake(options => options.cb(new Error('traces failed')));
      connection.sendLogs.callsFake(options => options.cb(new Error('logs failed')));

      dispatcher.exportSpans([createSpan(), createLogSpan({ s: '1234567893' })], (...args) => {
        callback(...args);
        expect(callback.calledOnce).to.be.true;
        expect(args[0].message).to.equal('traces failed');
        expect(args[1]).to.have.lengthOf(2);
        done();
      });
    });

    it('should drop log spans and not fail if the connection has no sendLogs', done => {
      delete connection.sendLogs;

      dispatcher.exportSpans([createLogSpan()], (error, failedSpans) => {
        expect(error).to.not.exist;
        expect(failedSpans).to.deep.equal([]);
        expect(connection.sendSpans.called).to.be.false;
        done();
      });
    });

    it('should transform trace spans and log spans into separate payloads', () => {
      const payload = dispatcher.transformSpans([createSpan(), createLogSpan({ s: '1234567893' })]);
      expect(payload.traces.resourceSpans[0].scopeSpans[0].spans).to.have.lengthOf(1);
      expect(payload.logs.resourceLogs[0].scopeLogs[0].logRecords).to.have.lengthOf(1);
    });
  });

  it('should report an error when exporting a Lambda bundle without a valid connection', done => {
    dispatcher.init({ logger: testUtils.createFakeLogger(), tracing: { otlp: { enabled: true } } }, null, {
      pid: 4711
    });

    dispatcher.exportBundle({ spans: [createSpan()], metrics: {} }, true, error => {
      expect(error.message).to.equal('No valid downstreamConnection available to export bundle.');
      done();
    });
  });

  it('should use the targets of the config passed to activate', done => {
    init(true);
    dispatcher.activate({ tracing: { otlp: { enabled: true, port: 4999, endpoint: 'http://otel:4318' } } });

    dispatcher.exportSpans([createSpan()], () => {
      expect(connection.sendSpans.getCall(0).args[0].target).to.deep.include({
        port: 4999,
        url: 'http://otel:4318/v1/traces'
      });
      done();
    });
  });

  it('should pick the format again on activate', done => {
    init(false);
    dispatcher.activate({ tracing: { otlp: { enabled: true, port: 4318 } } });

    dispatcher.exportSpans([createSpan()], () => {
      expect(connection.sendSpans.getCall(0).args[0].spans).to.have.property('resourceSpans');
      done();
    });
  });

  describe('metrics', () => {
    const metrics = { pid: 1, name: 'test-app' };

    it('should send the Instana payload untransformed with a PID-derived target', done => {
      init(false);

      dispatcher.exportMetrics(metrics, () => {
        expect(connection.sendMetrics.calledOnce).to.be.true;
        expect(connection.sendMetrics.getCall(0).args[0].data).to.equal(metrics);
        expect(connection.sendMetrics.getCall(0).args[0].target).to.deep.equal({
          path: '/com.instana.plugin.nodejs.4711'
        });
        done();
      });
    });

    it('should transform the payload to OTLP and tell the connection where to deliver it', done => {
      init(true);

      dispatcher.exportMetrics(metrics, () => {
        expect(connection.sendMetrics.getCall(0).args[0].data).to.have.property('resourceMetrics');
        expect(connection.sendMetrics.getCall(0).args[0].target).to.deep.include({ path: '/v1/metrics', port: 4318 });
        done();
      });
    });
  });

  describe('downstream connection validation', () => {
    const metrics = { pid: 1, name: 'test-app' };

    function initWith(downstreamConnection) {
      const logger = testUtils.createFakeLogger();
      logger.error = sinon.stub();
      dispatcher.init({ logger, tracing: { otlp: { enabled: false } } }, downstreamConnection);
      return logger;
    }

    [
      ['no connection is set', () => undefined, 'No downstreamConnection has been set.'],
      [
        'sendSpans is missing',
        () => ({ sendMetrics: () => {} }),
        'Configured downstreamConnection has no attribute "sendSpans".'
      ],
      [
        'sendSpans is not a function',
        () => ({ sendSpans: 'x', sendMetrics: () => {} }),
        'downstreamConnection.sendSpans is not a function.'
      ],
      [
        'sendMetrics is missing',
        () => ({ sendSpans: () => {} }),
        'Configured downstreamConnection has no attribute "sendMetrics".'
      ],
      [
        'sendMetrics is not a function',
        () => ({ sendSpans: () => {}, sendMetrics: 'x' }),
        'downstreamConnection.sendMetrics is not a function.'
      ]
    ].forEach(([description, createConnection, message]) => {
      it(`should log an error and fail exports when ${description}`, done => {
        const logger = initWith(createConnection());
        expect(logger.error.calledWith(message)).to.be.true;

        dispatcher.exportSpans([createSpan()], (spansError, failedSpans) => {
          expect(spansError).to.be.an('error');
          expect(failedSpans).to.have.lengthOf(1);

          dispatcher.exportMetrics(metrics, metricsError => {
            expect(metricsError).to.be.an('error');
            done();
          });
        });
      });
    });
  });

  describe('events', () => {
    const event = {
      title: 'Unhandled promise rejection',
      text: 'Something went wrong',
      severity: 5
    };

    [false, true].forEach(otlpEnabled => {
      describe(otlpEnabled ? 'otlp format' : 'instana format', () => {
        beforeEach(() => init(otlpEnabled));

        it('should forward events to the connection without transformation', done => {
          dispatcher.sendEvent(event, error => {
            expect(error).to.not.exist;
            expect(connection.sendEvent.calledOnce).to.be.true;
            expect(connection.sendEvent.getCall(0).args[0]).to.equal(event);
            done();
          });
        });

        it('should propagate errors from the connection', done => {
          const sendError = new Error('event sending failed');
          connection.sendEvent.callsFake((_event, cb) => cb(sendError));

          dispatcher.sendEvent(event, error => {
            expect(error).to.equal(sendError);
            done();
          });
        });
      });
    });

    it('should return an error when no connection is available', done => {
      dispatcher.init(
        {
          logger: testUtils.createFakeLogger(),
          tracing: {
            otlp: {
              enabled: false
            }
          }
        },
        undefined
      );

      dispatcher.sendEvent(event, error => {
        expect(error).to.be.an('error');
        expect(error.message).to.equal('No valid downstreamConnection available to send event.');
        done();
      });
    });

    it('should return an error when the connection does not support sendEvent', done => {
      delete connection.sendEvent;
      init(false);

      dispatcher.sendEvent(event, error => {
        expect(error).to.be.an('error');
        expect(error.message).to.equal('Configured downstreamConnection has no function "sendEvent".');
        done();
      });
    });
  });
});
