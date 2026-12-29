/*
 * (c) Copyright IBM Corp. 2026
 */

/* global BigInt */

'use strict';

const expect = require('chai').expect;
const samplingUtil = require('../../../src/tracing/sampling/util');

// 2^56 * (100 - rate) / 100, as calculated by the config normalizer
const threshold50 = '36028797018963968'; // 0x80000000000000
const threshold25 = '54043195528445952'; // 0xc0000000000000
const threshold10 = '64851834634135142'; // 0xe6666666666666
const threshold99 = '720575940379279'; // 0x28f5c28f5c28f

describe('tracing/sampling/util', () => {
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

  describe('parseOtelThreshold', () => {
    it('must right-pad a threshold with removed trailing zeros to 14 digits', () => {
      expect(samplingUtil.parseOtelThreshold('8')).to.equal(threshold50);
      expect(samplingUtil.parseOtelThreshold('c')).to.equal(threshold25);
      expect(samplingUtil.parseOtelThreshold('e666')).to.equal('64851394829484032');
    });

    it('must keep the leading zeros and parse a threshold with all 14 digits', () => {
      expect(samplingUtil.parseOtelThreshold('028f')).to.equal('720180116193280');
      expect(samplingUtil.parseOtelThreshold('e6666666666666')).to.equal(threshold10);
    });
  });

  describe('formatOtelThreshold', () => {
    it('must strip trailing zeros like OpenTelemetry', () => {
      expect(samplingUtil.formatOtelThreshold(threshold50, 4)).to.equal('8');
      expect(samplingUtil.formatOtelThreshold(threshold25, 4)).to.equal('c');
      expect(samplingUtil.formatOtelThreshold(threshold50, 14)).to.equal('8');
    });

    it('must keep at least one digit', () => {
      expect(samplingUtil.formatOtelThreshold('0', 4)).to.equal('0');
    });

    it('must truncate, not round', () => {
      expect(samplingUtil.formatOtelThreshold(threshold10, 4)).to.equal('e666');
      expect(samplingUtil.formatOtelThreshold(threshold10, 14)).to.equal('e6666666666666');
    });

    it('must keep leading zeros', () => {
      expect(samplingUtil.formatOtelThreshold(threshold99, 4)).to.equal('028f');
    });

    it('must support the full 14 digit range', () => {
      expect(samplingUtil.formatOtelThreshold(threshold99, 14)).to.equal('028f5c28f5c28f');
      expect(samplingUtil.formatOtelThreshold('1', 14)).to.equal('00000000000001');
    });

    it('must accept bigint and number thresholds', () => {
      expect(samplingUtil.formatOtelThreshold(BigInt(threshold50), 4)).to.equal('8');
      expect(samplingUtil.formatOtelThreshold(4096, 14)).to.equal('00000000001');
    });
  });
});
