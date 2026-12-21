/*
 * (c) Copyright IBM Corp. 2026
 */

/* global BigInt */

'use strict';

const expect = require('chai').expect;
const samplingUtil = require('../../src/tracing/samplingUtil');

// 2^56 * (100 - rate) / 100, as calculated by the config normalizer
const threshold50 = '36028797018963968'; // 0x80000000000000
const threshold25 = '54043195528445952'; // 0xc0000000000000
const threshold10 = '64851834634135142'; // 0xe6666666666666
const threshold99 = '720575940379279'; // 0x28f5c28f5c28f

function configWithSampling(sampling) {
  return { tracing: { sampling } };
}

describe('tracing/samplingUtil', () => {
  describe('extractRandomnessValue', () => {
    it('must use the least-significant 56 bits of a 128 bit trace ID', () => {
      expect(samplingUtil.extractRandomnessValue('0123456789abcdef0123456789abcdef')).to.equal(
        BigInt('0x23456789abcdef')
      );
    });

    it('must use the least-significant 56 bits of a 64 bit trace ID', () => {
      expect(samplingUtil.extractRandomnessValue('0123456789abcdef')).to.equal(BigInt('0x23456789abcdef'));
    });
  });

  describe('shouldSample', () => {
    it('must sample if rv >= threshold and not sample if rv < threshold', () => {
      expect(samplingUtil.shouldSample(BigInt(10), '10')).to.be.true;
      expect(samplingUtil.shouldSample(BigInt(11), '10')).to.be.true;
      expect(samplingUtil.shouldSample(BigInt(9), '10')).to.be.false;
    });

    it('must always sample with threshold 0', () => {
      expect(samplingUtil.shouldSample(BigInt(0), '0')).to.be.true;
    });
  });

  describe('thresholdToHex', () => {
    it('must strip trailing zeros like OpenTelemetry', () => {
      expect(samplingUtil.thresholdToHex(threshold50, 4)).to.equal('8');
      expect(samplingUtil.thresholdToHex(threshold25, 4)).to.equal('c');
      expect(samplingUtil.thresholdToHex(threshold50, 14)).to.equal('8');
    });

    it('must keep at least one digit', () => {
      expect(samplingUtil.thresholdToHex('0', 4)).to.equal('0');
    });

    it('must truncate, not round', () => {
      expect(samplingUtil.thresholdToHex(threshold10, 4)).to.equal('e666');
      expect(samplingUtil.thresholdToHex(threshold10, 14)).to.equal('e6666666666666');
    });

    it('must keep leading zeros', () => {
      expect(samplingUtil.thresholdToHex(threshold99, 4)).to.equal('028f');
    });

    it('must support the full 14 digit range', () => {
      expect(samplingUtil.thresholdToHex(threshold99, 14)).to.equal('028f5c28f5c28f');
      expect(samplingUtil.thresholdToHex('1', 14)).to.equal('00000000000001');
    });

    it('must accept bigint and number thresholds', () => {
      expect(samplingUtil.thresholdToHex(BigInt(threshold50), 4)).to.equal('8');
      expect(samplingUtil.thresholdToHex(4096, 14)).to.equal('00000000001');
    });
  });

  describe('hexToThreshold', () => {
    it('must convert a full precision value', () => {
      expect(samplingUtil.hexToThreshold('80000000000000')).to.equal(threshold50);
    });

    it('must right-pad values from senders that strip trailing zeros', () => {
      expect(samplingUtil.hexToThreshold('8')).to.equal(threshold50);
      expect(samplingUtil.hexToThreshold('c')).to.equal(threshold25);
      expect(samplingUtil.hexToThreshold('8000')).to.equal(threshold50);
    });

    it('must round-trip with thresholdToHex when the threshold has no digits beyond the precision', () => {
      expect(samplingUtil.hexToThreshold(samplingUtil.thresholdToHex(threshold50, 4))).to.equal(threshold50);
    });
  });

  describe('writeThresholdAsJsonNumber', () => {
    it('must write span.sm.th as a JSON number without losing precision', () => {
      const threshold1 = '71337018097548656'; // rate 1%, larger than 2^53, so not exact as a JS number
      const serialized = JSON.stringify([{ n: 'a', sm: { s: 1, th: threshold1, p: 4 } }]);
      expect(samplingUtil.writeThresholdAsJsonNumber(serialized)).to.equal(
        '[{"n":"a","sm":{"s":1,"th":71337018097548656,"p":4}}]'
      );
    });

    it('must handle every span of a list', () => {
      const serialized = JSON.stringify([
        { sm: { s: 1, th: threshold50, p: 4 } },
        { n: 'no sm' },
        { sm: { s: 1, th: threshold25, p: 14 } }
      ]);
      expect(samplingUtil.writeThresholdAsJsonNumber(serialized)).to.equal(
        `[{"sm":{"s":1,"th":${threshold50},"p":4}},{"n":"no sm"},{"sm":{"s":1,"th":${threshold25},"p":14}}]`
      );
    });

    it('must not touch payloads without span.sm', () => {
      const serialized = JSON.stringify({ n: 'a', data: { x: '1' } });
      expect(samplingUtil.writeThresholdAsJsonNumber(serialized)).to.equal(serialized);
    });

    it('must not touch strings in user data that look like span.sm', () => {
      const serialized = JSON.stringify([
        { data: { header: '"sm":{"s":1,"th":"5"' }, sm: { s: 1, th: threshold50, p: 4 } }
      ]);
      const result = samplingUtil.writeThresholdAsJsonNumber(serialized);
      // the user data is exactly as before, only the real span.sm.th has been turned into a number
      expect(JSON.parse(result)[0].data.header).to.equal('"sm":{"s":1,"th":"5"');
      expect(result).to.contain(`"th":${threshold50},"p":4}`);
    });

    it('must produce valid JSON', () => {
      const serialized = JSON.stringify([{ sm: { s: 1, th: threshold10, p: 4 } }]);
      expect(() => JSON.parse(samplingUtil.writeThresholdAsJsonNumber(serialized))).to.not.throw();
    });
  });

  describe('decideForNewTrace', () => {
    // rv is the last 14 hex digits of the trace ID. With the 50% threshold 0x80000000000000, rv 0x90000000000000 is
    // sampled and rv 0x10000000000000 is not.
    const traceIdAboveThreshold = 'aaaaaaaaaaaaaaaaaa90000000000000';
    const traceIdBelowThreshold = 'aaaaaaaaaaaaaaaaaa10000000000000';

    afterEach(() => {
      samplingUtil.init(configWithSampling(undefined));
    });

    it('must return null when sampling is not configured', () => {
      samplingUtil.init(configWithSampling(undefined));
      expect(samplingUtil.decideForNewTrace(traceIdBelowThreshold)).to.be.null;
    });

    it('must return null when the configuration is missing completely', () => {
      samplingUtil.init({});
      expect(samplingUtil.decideForNewTrace(traceIdBelowThreshold)).to.be.null;
    });

    it('must return null for a rate of 100% (threshold 0), nothing is added to spans or headers', () => {
      samplingUtil.init(configWithSampling({ rate: 100, type: 1, threshold: '0', precision: 4 }));
      expect(samplingUtil.decideForNewTrace(traceIdBelowThreshold)).to.be.null;
    });

    it('must return null for sampling type NONE', () => {
      samplingUtil.init(configWithSampling({ type: 0, threshold: threshold50, precision: 4 }));
      expect(samplingUtil.decideForNewTrace(traceIdBelowThreshold)).to.be.null;
    });

    it('must sample a trace with rv >= threshold', () => {
      samplingUtil.init(configWithSampling({ rate: 50, type: 1, threshold: threshold50, precision: 4 }));
      const decision = samplingUtil.decideForNewTrace(traceIdAboveThreshold);
      expect(decision.sampled).to.be.true;
      expect(decision.sm).to.deep.equal({ s: 1, th: threshold50, p: 4 });
      expect(decision.thresholdHex).to.equal('8');
      expect(decision.precision).to.equal(4);
      expect(decision.type).to.equal(1);
    });

    it('must not sample a trace with rv < threshold', () => {
      samplingUtil.init(configWithSampling({ rate: 50, type: 1, threshold: threshold50, precision: 4 }));
      expect(samplingUtil.decideForNewTrace(traceIdBelowThreshold).sampled).to.be.false;
    });

    it('must use the precision from the configuration', () => {
      samplingUtil.init(configWithSampling({ type: 1, threshold: threshold10, precision: 14 }));
      const decision = samplingUtil.decideForNewTrace(traceIdAboveThreshold);
      expect(decision.thresholdHex).to.equal('e6666666666666');
      expect(decision.sm.p).to.equal(14);
    });

    it('must read the configuration for every decision (agent config arrives after init)', () => {
      const config = configWithSampling(undefined);
      samplingUtil.init(config);
      expect(samplingUtil.decideForNewTrace(traceIdBelowThreshold)).to.be.null;

      config.tracing.sampling = { rate: 50, type: 1, threshold: threshold50, precision: 4 };
      expect(samplingUtil.decideForNewTrace(traceIdBelowThreshold).sampled).to.be.false;

      config.tracing.sampling = { rate: 100, type: 1, threshold: '0', precision: 4 };
      expect(samplingUtil.decideForNewTrace(traceIdBelowThreshold)).to.be.null;
    });
  });

  describe('fromUpstreamThreshold', () => {
    it('must return null when the upstream sent no threshold', () => {
      expect(samplingUtil.fromUpstreamThreshold(undefined, 4, 1)).to.be.null;
    });

    it('must derive sm from the incoming threshold, defaulting precision and type', () => {
      const result = samplingUtil.fromUpstreamThreshold('8', undefined, undefined);
      expect(result.sm).to.deep.equal({ s: 1, th: threshold50, p: 4 });
      expect(result.precision).to.equal(4);
      expect(result.type).to.equal(1);
    });

    it('must reuse pr and ty from an upstream Instana tracer', () => {
      const result = samplingUtil.fromUpstreamThreshold('c000', 6, 1);
      expect(result.sm).to.deep.equal({ s: 1, th: threshold25, p: 6 });
      expect(result.precision).to.equal(6);
    });
  });
});
