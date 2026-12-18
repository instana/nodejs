/*
 * (c) Copyright IBM Corp. 2026
 */

/* global BigInt */

'use strict';

const expect = require('chai').expect;
const samplingUtil = require('../../src/tracing/samplingUtil');

describe('tracing/samplingUtil', () => {
  describe('extractRandomnessValue', () => {
    it('must use the least-significant 56 bits of a 128 bit trace ID', () => {
      expect(samplingUtil.extractRandomnessValue('0123456789abcdef0123456789abcdef')).to.equal(
        BigInt('0x23456789abcdef')
      );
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

  describe('isRejected', () => {
    // 2^56 is larger than any 56 bit randomness value.
    const REJECT_ALL_THRESHOLD = '72057594037927936';
    const traceId = '0123456789abcdef0123456789abcdef';

    function init(threshold) {
      samplingUtil.init({ tracing: { sampling: threshold != null ? { threshold } : undefined } });
    }

    afterEach(() => {
      init(undefined);
    });

    it('must not reject if sampling is not configured', () => {
      init(undefined);
      expect(samplingUtil.isRejected(traceId)).to.be.false;
    });

    it('must not reject with threshold 0', () => {
      init('0');
      expect(samplingUtil.isRejected(traceId)).to.be.false;
    });

    it('must reject if the randomness value is below the threshold', () => {
      init(REJECT_ALL_THRESHOLD);
      expect(samplingUtil.isRejected(traceId)).to.be.true;
    });

    it('must pick up a new threshold on activate', () => {
      init(undefined);
      samplingUtil.activate({ tracing: { sampling: { threshold: REJECT_ALL_THRESHOLD } } });
      expect(samplingUtil.isRejected(traceId)).to.be.true;
    });
  });
});
