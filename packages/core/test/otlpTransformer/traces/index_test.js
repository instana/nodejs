/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const { expect } = require('chai');
const otlp = require('../../../src/otlpTransformer');
const tracesTransformer = require('../../../src/otlpTransformer/traces');

describe('otlpTransformer/traces', () => {
  describe('init', () => {
    it('should not throw when initialised with a config', () => {
      expect(() => tracesTransformer.init({ logger: { debug() {} } })).to.not.throw();
    });

    it('should not throw when initialised without a config', () => {
      expect(() => tracesTransformer.init(undefined)).to.not.throw();
    });
  });

  describe('transform', () => {
    before(() => {
      otlp.init({
        serviceName: 'otlp-traces-index-test',
        logger: { debug() {} },
        tracing: { otlp: { enabled: true, semConvVersion: '1.23' } }
      });
    });

    it('should return an empty resourceSpans array for an empty batch', () => {
      expect(tracesTransformer.transform([])).to.deep.equal({ resourceSpans: [] });
    });

    it('should delegate to the converter and return an OTLP traces payload', () => {
      const span = {
        t: '0123456789abcdef',
        s: 'fedcba9876543210',
        n: 'node.http.server',
        k: 1,
        ts: 1700000000000,
        d: 5,
        ec: 0,
        f: { e: '1234', h: 'agent-uuid' },
        data: { http: { operation: 'get', path: '/foo', status: 200 } }
      };

      const payload = tracesTransformer.transform([span]);

      expect(payload.resourceSpans).to.be.an('array').with.lengthOf(1);
      expect(payload.resourceSpans[0].scopeSpans[0].spans).to.have.lengthOf(1);
    });
  });
});
