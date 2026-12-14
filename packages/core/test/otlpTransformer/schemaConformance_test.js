/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const { expect } = require('chai');
const fs = require('node:fs');
const path = require('node:path');

const otlp = require('../../src/otlpTransformer');
const { validateTracesPayload, validateLogsPayload, validateMetricsPayload } = require('./otlpSchema');

function createSpan(overrides = {}) {
  return {
    t: '0123456789abcdef',
    s: 'fedcba9876543210',
    n: 'custom.span',
    k: 1,
    ts: 1710000000000,
    d: 25,
    ec: 0,
    ...overrides,
    f: { e: '321', h: 'host-id-1', ...(overrides.f || {}) },
    data: { ...(overrides.data || {}) }
  };
}

describe('otlpTransformer/schema conformance', () => {
  before(() => {
    otlp.init({
      serviceName: 'otlp-schema-test',
      logger: { debug() {}, warn() {}, error() {} },
      tracing: { otlp: { enabled: true, semConvVersion: '1.23' } }
    });
  });

  describe('traces', () => {
    it('should produce a schema conformant payload for different span kinds', () => {
      const spans = [
        createSpan({
          n: 'node.http.server',
          k: 1,
          data: { http: { operation: 'get', path: '/users/42', path_tpl: '/users/:id', status: 200 } }
        }),
        createSpan({
          s: '1111111111111111',
          p: 'fedcba9876543210',
          n: 'node.http.client',
          k: 2,
          data: { http: { operation: 'post', endpoints: 'https://example.test/x', status: 503 } },
          ec: 1
        }),
        createSpan({
          s: '2222222222222222',
          p: 'fedcba9876543210',
          n: 'postgres',
          k: 2,
          data: { pg: { stmt: 'SELECT 1', host: 'db', port: 5432, db: 'app', user: 'u' } }
        }),
        createSpan({ s: '3333333333333333', n: 'sdk', k: 3, data: { sdk: { name: 'custom' } } })
      ];

      const payload = otlp.traces.transform(spans);

      expect(payload.resourceSpans[0].scopeSpans[0].spans).to.have.lengthOf(spans.length);
      expect(validateTracesPayload(payload)).to.deep.equal([]);
    });

    it('should left-pad 64 bit Instana trace ids to 128 bit', () => {
      const payload = otlp.traces.transform([
        createSpan({ n: 'node.http.server', data: { http: { operation: 'get', path: '/' } } })
      ]);

      expect(payload.resourceSpans[0].scopeSpans[0].spans[0].traceId).to.equal('00000000000000000123456789abcdef');
    });

    it('should produce a valid empty payload for an empty batch', () => {
      expect(validateTracesPayload(otlp.traces.transform([]))).to.deep.equal([]);
    });
  });

  describe('logs', () => {
    it('should produce a schema conformant payload for log spans', () => {
      const spans = ['debug', 'info', 'warn', 'error'].map((level, i) =>
        createSpan({
          s: `${i}`.repeat(16),
          n: 'log.pino',
          k: 3,
          data: { log: { message: `message ${level}`, level } }
        })
      );

      const payload = otlp.logs.transform(spans);

      expect(payload.resourceLogs[0].scopeLogs[0].logRecords).to.have.lengthOf(spans.length);
      expect(validateLogsPayload(payload)).to.deep.equal([]);
    });
  });

  describe('metrics', () => {
    it('should produce a schema conformant payload for the metrics fixture', () => {
      const input = JSON.parse(fs.readFileSync(path.join(__dirname, 'metrics/fixtures/input/metrics.json'), 'utf8'));

      const payload = otlp.metrics.transform(input);

      expect(payload.resourceMetrics).to.have.lengthOf(1);
      expect(validateMetricsPayload(payload)).to.deep.equal([]);
    });
  });

  describe('validator self-check', () => {
    it('should reject malformed traces', () => {
      const errors = validateTracesPayload({
        resourceSpans: [
          {
            resource: { attributes: [{ key: 'a', value: { stringValue: 'x', intValue: 1 } }] },
            scopeSpans: [
              {
                scope: { name: 's' },
                spans: [
                  {
                    traceId: '123',
                    spanId: 'XYZ',
                    name: '',
                    kind: 9,
                    startTimeUnixNano: 1700000000000000000,
                    endTimeUnixNano: '5'
                  }
                ]
              }
            ]
          }
        ]
      });

      expect(errors.join('\n')).to.match(/exactly one value field/);
      expect(errors.join('\n')).to.match(/traceId must be 32/);
      expect(errors.join('\n')).to.match(/spanId must be 16/);
      expect(errors.join('\n')).to.match(/name must be a non-empty/);
      expect(errors.join('\n')).to.match(/kind must be 0..5/);
      expect(errors.join('\n')).to.match(/startTimeUnixNano: must be a decimal uint64 string/);
    });

    it('should reject spans that end before they start', () => {
      const span = (start, end) => ({
        resourceSpans: [
          {
            resource: {},
            scopeSpans: [
              {
                scope: { name: 's' },
                spans: [
                  {
                    traceId: '0'.repeat(32),
                    spanId: '1'.repeat(16),
                    name: 'n',
                    kind: 1,
                    startTimeUnixNano: start,
                    endTimeUnixNano: end
                  }
                ]
              }
            ]
          }
        ]
      });

      expect(validateTracesPayload(span('1700000000005000000', '1700000000000000000')).join()).to.match(
        /must not be before/
      );
      expect(validateTracesPayload(span('999', '1000'))).to.deep.equal([]);
      expect(validateTracesPayload(span('1000', '1000'))).to.deep.equal([]);
    });

    it('should reject malformed logs', () => {
      const errors = validateLogsPayload({
        resourceLogs: [
          {
            resource: {},
            scopeLogs: [{ scope: { name: 's' }, logRecords: [{ timeUnixNano: 'x', severityNumber: 99, body: 'text' }] }]
          }
        ]
      });

      expect(errors.join('\n')).to.match(/timeUnixNano: must be a decimal uint64 string/);
      expect(errors.join('\n')).to.match(/severityNumber must be 0..24/);
      expect(errors.join('\n')).to.match(/AnyValue must be an object/);
    });

    it('should reject malformed metrics', () => {
      const errors = validateMetricsPayload({
        resourceMetrics: [
          {
            resource: {},
            scopeMetrics: [
              {
                scope: { name: 's' },
                metrics: [
                  { name: 'both', gauge: { dataPoints: [] }, sum: { dataPoints: [] } },
                  {
                    name: 'sum',
                    sum: { aggregationTemporality: 5, dataPoints: [{ timeUnixNano: '1', asInt: 1, asDouble: 1 }] }
                  },
                  {
                    name: 'hist',
                    histogram: {
                      aggregationTemporality: 1,
                      dataPoints: [{ timeUnixNano: '1', count: 1, bucketCounts: [1, 2], explicitBounds: [] }]
                    }
                  }
                ]
              }
            ]
          }
        ]
      });

      expect(errors.join('\n')).to.match(/exactly one metric data field/);
      expect(errors.join('\n')).to.match(/aggregationTemporality must be 1/);
      expect(errors.join('\n')).to.match(/isMonotonic must be a boolean/);
      expect(errors.join('\n')).to.match(/exactly one of asInt\/asDouble/);
      expect(errors.join('\n')).to.match(/bucketCounts.length must be explicitBounds.length \+ 1/);
    });

    it('should reject a payload with a wrong top level shape', () => {
      expect(validateTracesPayload({})).to.have.lengthOf(1);
      expect(validateLogsPayload(null)).to.have.lengthOf(1);
      expect(validateMetricsPayload('x')).to.have.lengthOf(1);
    });
  });
});
