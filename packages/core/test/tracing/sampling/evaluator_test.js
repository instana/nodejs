/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const expect = require('chai').expect;
const sinon = require('sinon');

const { ENTRY, EXIT } = require('../../../src/tracing/constants');
const samplingEvaluator = require('../../../src/tracing/sampling/evaluator');

// 2^56 * (100 - rate) / 100, as calculated by the config normalizer
const threshold50 = '36028797018963968'; // 0x80000000000000
const threshold10 = '64851834634135142'; // 0xe6666666666666

// rv is the last 14 hex digits of the trace ID. With the 50% threshold 0x80000000000000, rv 0x90000000000000 is
// sampled and rv 0x10000000000000 is not.
const sampledTraceId = 'aaaaaaaaaaaaaaaaaa90000000000000';
const unsampledTraceId = 'aaaaaaaaaaaaaaaaaa10000000000000';

function configWithSampling(sampling) {
  return { tracing: { sampling } };
}

function httpEntrySpan(traceId) {
  return { n: 'node.http.server', k: ENTRY, t: traceId, p: undefined, data: {} };
}

describe('tracing/sampling/evaluator', () => {
  afterEach(() => {
    samplingEvaluator.init({ tracing: {} });
  });

  describe('a trace that starts at this tracer', () => {
    it('must not decide when sampling is not configured', () => {
      samplingEvaluator.init(configWithSampling(undefined));
      expect(samplingEvaluator.evaluate(httpEntrySpan(unsampledTraceId))).to.be.null;
    });

    it('must sample every trace for a rate of 100% (threshold 0) and describe it', () => {
      samplingEvaluator.init(configWithSampling({ rate: 100, type: 1, threshold: '0', precision: 4 }));
      const decision = samplingEvaluator.evaluate(httpEntrySpan(unsampledTraceId));
      expect(decision.sampled).to.be.true;
      expect(decision.sm).to.deep.equal({ s: 1, th: '0', p: 4 });
      expect(decision.thresholdHex).to.equal('0');
    });

    it('must sample a trace with rv >= threshold', () => {
      samplingEvaluator.init(configWithSampling({ rate: 50, type: 1, threshold: threshold50, precision: 4 }));
      const decision = samplingEvaluator.evaluate(httpEntrySpan(sampledTraceId));
      expect(decision.sampled).to.be.true;
      expect(decision.sm).to.deep.equal({ s: 1, th: threshold50, p: 4 });
      expect(decision.thresholdHex).to.equal('8');
      expect(decision.precision).to.equal(4);
      expect(decision.type).to.equal(1);
    });

    it('must not sample a trace with rv < threshold', () => {
      const traceStub = sinon.stub();
      samplingEvaluator.init({
        ...configWithSampling({ rate: 50, type: 1, threshold: threshold50, precision: 4 }),
        logger: { trace: traceStub }
      });
      expect(samplingEvaluator.evaluate(httpEntrySpan(unsampledTraceId)).sampled).to.be.false;
      expect(traceStub.calledOnce).to.be.true;
      expect(traceStub.firstCall.args[0]).to.include(`Sampling decision: trace ${unsampledTraceId} was not sampled`);
    });

    it('must only return the sampled flag for a trace that is not sampled', () => {
      samplingEvaluator.init(configWithSampling({ rate: 50, type: 1, threshold: threshold50, precision: 4 }));
      expect(samplingEvaluator.evaluate(httpEntrySpan(unsampledTraceId))).to.deep.equal({ sampled: false });
    });

    it('must use the precision from the configuration', () => {
      samplingEvaluator.init(configWithSampling({ type: 1, threshold: threshold10, precision: 14 }));
      // rv 0xf0000000000000 >= threshold 0xe6666666666666
      const decision = samplingEvaluator.evaluate(httpEntrySpan('aaaaaaaaaaaaaaaaaaf0000000000000'));
      expect(decision.thresholdHex).to.equal('e6666666666666');
      expect(decision.sm.p).to.equal(14);
    });

    it('must read the configuration for every decision (agent config arrives after init)', () => {
      const config = configWithSampling(undefined);
      samplingEvaluator.init(config);
      expect(samplingEvaluator.evaluate(httpEntrySpan(unsampledTraceId))).to.be.null;

      config.tracing.sampling = { rate: 50, type: 1, threshold: threshold50, precision: 4 };
      expect(samplingEvaluator.evaluate(httpEntrySpan(unsampledTraceId)).sampled).to.be.false;

      config.tracing.sampling = { rate: 100, type: 1, threshold: '0', precision: 4 };
      expect(samplingEvaluator.evaluate(httpEntrySpan(unsampledTraceId)).sampled).to.be.true;
    });
  });

  describe('spans that take no part in sampling', () => {
    beforeEach(() => {
      samplingEvaluator.init(configWithSampling({ rate: 50, type: 1, threshold: threshold50, precision: 4 }));
    });

    it('must not decide for an HTTP entry span with a parent span without a W3C trace context', () => {
      expect(samplingEvaluator.evaluate({ ...httpEntrySpan(unsampledTraceId), p: 'bbbbbbbbbbbbbbbb' })).to.be.null;
    });

    it('must not decide for an HTTP entry span with a parent ID without an ot threshold upstream', () => {
      const span = { ...httpEntrySpan(unsampledTraceId), p: 'bbbbbbbbbbbbbbbb' };
      expect(samplingEvaluator.evaluate(span)).to.be.null;
      expect(samplingEvaluator.evaluate(span, undefined, w3cContext({}))).to.be.null;
    });

    it('must not decide for other spans than HTTP server entry spans without a parent span', () => {
      expect(samplingEvaluator.evaluate({ ...httpEntrySpan(unsampledTraceId), n: 'kafka' })).to.be.null;
      expect(samplingEvaluator.evaluate({ ...httpEntrySpan(unsampledTraceId), k: EXIT })).to.be.null;
    });

    it('must not report span.sm for a span whose parent span has no span.sm', () => {
      const exitSpan = { ...httpEntrySpan(unsampledTraceId), k: EXIT };
      expect(samplingEvaluator.evaluate(exitSpan, { sm: undefined })).to.be.null;
    });

    it('must report the span.sm of the parent span for a span with a parent span', () => {
      const exitSpan = { ...httpEntrySpan(unsampledTraceId), k: EXIT };
      const sm = { s: 1, th: threshold50, p: 4 };
      const decision = samplingEvaluator.evaluate(exitSpan, { sm });
      expect(decision.sampled).to.be.true;
      expect(decision.sm).to.deep.equal(sm);
      expect(decision.precision).to.equal(4);
      expect(decision.type).to.equal(1);
    });
  });

  describe('a trace that continues from another service', () => {
    const continuingSpan = { ...httpEntrySpan(unsampledTraceId), p: 'bbbbbbbbbbbbbbbb' };

    beforeEach(() => {
      samplingEvaluator.init(configWithSampling({ rate: 10, type: 1, threshold: threshold10, precision: 14 }));
    });

    it('must report th from ot and the defaults pr:4;ty:1 for a trace from OpenTelemetry', () => {
      const decision = samplingEvaluator.evaluate(continuingSpan, undefined, w3cContext({ th: '8' }));
      expect(decision.sampled).to.be.true;
      expect(decision.sm).to.deep.equal({ s: 1, th: threshold50, p: 4 });
      expect(decision.precision).to.equal(4);
      expect(decision.type).to.equal(1);
      // the ot key-value pair is forwarded unchanged
      expect(decision.thresholdHex).to.be.undefined;
    });

    it('must take pr and ty from the in key-value pair of a trace from Instana', () => {
      const decision = samplingEvaluator.evaluate(
        continuingSpan,
        undefined,
        w3cContext({ th: 'e666', pr: 14, ty: 2 })
      );
      // e666 is right-padded with zeros to 14 digits: 0xe6660000000000
      expect(decision.sm).to.deep.equal({ s: 2, th: '64851394829484032', p: 14 });
      expect(decision.precision).to.equal(14);
      expect(decision.type).to.equal(2);
    });
  });
});

function w3cContext({ th, pr, ty }) {
  return {
    getOtelThreshold: () => th,
    instanaPrecision: pr,
    instanaSamplingType: ty
  };
}
