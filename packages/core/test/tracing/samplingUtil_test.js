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
});
