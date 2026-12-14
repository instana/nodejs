/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const { expect } = require('chai');
const otlpTransformer = require('../../src/otlpTransformer');

describe('otlpTransformer', () => {
  describe('getExportTarget', () => {
    function init(otlpConfig) {
      otlpTransformer.init({ tracing: { otlp: otlpConfig } });
    }

    it('should resolve path and port for a signal', () => {
      init({ enabled: true, port: 4318 });

      expect(otlpTransformer.getExportTarget('traces')).to.deep.equal({
        path: '/v1/traces',
        port: 4318
      });
      expect(otlpTransformer.getExportTarget('logs').path).to.equal('/v1/logs');
      expect(otlpTransformer.getExportTarget('metrics').path).to.equal('/v1/metrics');
    });

    it('should add url and headers if an endpoint is configured', () => {
      init({ enabled: true, port: 4318, endpoint: 'https://otlp.example.com:4318/prefix', headers: { a: 'b' } });

      expect(otlpTransformer.getExportTarget('logs')).to.deep.equal({
        path: '/v1/logs',
        port: 4318,
        url: 'https://otlp.example.com:4318/prefix/v1/logs',
        headers: { a: 'b' }
      });
    });

    it('should not add a url if no endpoint is configured, even if OTLP is enabled', () => {
      init({ enabled: true, port: 4318, headers: { a: 'b' } });

      expect(otlpTransformer.getExportTarget('traces')).to.deep.equal({ path: '/v1/traces', port: 4318 });
      expect(otlpTransformer.getExportTarget('logs')).to.deep.equal({ path: '/v1/logs', port: 4318 });
    });

    it('should use only the signal-specific endpoint if the base endpoint is not set', () => {
      init({ enabled: true, port: 4318, traces: { endpoint: 'http://traces:4318/custom' }, headers: { a: 'b' } });

      expect(otlpTransformer.getExportTarget('traces').url).to.equal('http://traces:4318/custom');
      expect(otlpTransformer.getExportTarget('logs').url).to.not.exist;
      expect(otlpTransformer.getExportTarget('logs').headers).to.not.exist;
    });

    it('should prefer a signal-specific endpoint and use it as is', () => {
      init({
        port: 4318,
        endpoint: 'http://localhost:4318',
        traces: { endpoint: 'http://traces:4318/custom' },
        logs: { endpoint: 'http://logs:4318/custom' },
        headers: { a: 'b' }
      });

      expect(otlpTransformer.getExportTarget('traces')).to.deep.equal({
        path: '/v1/traces',
        port: 4318,
        url: 'http://traces:4318/custom',
        headers: { a: 'b' }
      });
      expect(otlpTransformer.getExportTarget('logs').url).to.equal('http://logs:4318/custom');
      expect(otlpTransformer.getExportTarget('metrics').url).to.equal('http://localhost:4318/v1/metrics');
    });

    it('should not produce a double slash if the endpoint has a trailing slash', () => {
      init({ port: 4318, endpoint: 'http://localhost:4318/' });

      expect(otlpTransformer.getExportTarget('traces').url).to.equal('http://localhost:4318/v1/traces');
    });

    it('should read the new config after activate', () => {
      init({ enabled: false, port: 4318 });
      expect(otlpTransformer.getExportTarget('traces').url).to.not.exist;

      otlpTransformer.activate({
        tracing: { otlp: { enabled: true, port: 4999, endpoint: 'http://localhost:4318', headers: { a: 'b' } } }
      });

      expect(otlpTransformer.getExportTarget('traces')).to.deep.equal({
        path: '/v1/traces',
        port: 4999,
        url: 'http://localhost:4318/v1/traces',
        headers: { a: 'b' }
      });
    });

    it('should not fail with an empty otlp config', () => {
      init({});

      expect(otlpTransformer.getExportTarget('traces')).to.deep.equal({ path: '/v1/traces', port: undefined });
    });
  });

  describe('splitSignals', () => {
    it('should return empty lists for an empty batch', () => {
      expect(otlpTransformer.splitSignals([])).to.deep.equal({ traceSpans: [], logSpans: [] });
    });

    it('should put non-log spans into traceSpans', () => {
      const http = { n: 'node.http.server', data: { http: { method: 'GET' } } };
      const exit = { n: 'postgres', data: { pg: { stmt: 'SELECT 1' } } };

      const { traceSpans, logSpans } = otlpTransformer.splitSignals([http, exit]);

      expect(traceSpans).to.deep.equal([http, exit]);
      expect(logSpans).to.deep.equal([]);
    });

    it('should put spans with data.log into logSpans', () => {
      const log = { n: 'log.pino', data: { log: { message: 'hello' } } };

      const { traceSpans, logSpans } = otlpTransformer.splitSignals([log]);

      expect(traceSpans).to.deep.equal([]);
      expect(logSpans).to.deep.equal([log]);
    });

    it('should put spans whose name starts with "log." into logSpans', () => {
      const log = { n: 'log.winston', data: {} };

      const { logSpans } = otlpTransformer.splitSignals([log]);

      expect(logSpans).to.deep.equal([log]);
    });

    it('should split a mixed batch and keep the original order within each signal', () => {
      const http = { n: 'node.http.server', data: {} };
      const log1 = { n: 'log.pino', data: { log: { message: '1' } } };
      const exit = { n: 'redis', data: {} };
      const log2 = { n: 'log.bunyan', data: { log: { message: '2' } } };

      const { traceSpans, logSpans } = otlpTransformer.splitSignals([http, log1, exit, log2]);

      expect(traceSpans).to.deep.equal([http, exit]);
      expect(logSpans).to.deep.equal([log1, log2]);
    });

    it('should treat falsy entries as non-log spans', () => {
      const { traceSpans, logSpans } = otlpTransformer.splitSignals([null, undefined]);

      expect(traceSpans).to.deep.equal([null, undefined]);
      expect(logSpans).to.deep.equal([]);
    });
  });
});
