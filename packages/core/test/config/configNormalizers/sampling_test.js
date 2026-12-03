/*
 * (c) Copyright IBM Corp. 2026
 */

/* eslint-disable no-loss-of-precision */

'use strict';

const { expect } = require('chai');
const samplingNormalizer = require('../../../src/config/normalizers/sampling');

describe('sampling normalizer', () => {
  describe('calculateThresholdFromRate', () => {
    it('should correctly calculate threshold for rate=100 (0% rejection)', () => {
      const th = samplingNormalizer.calculateThresholdFromRate(100);
      expect(th).to.equal(0n);
    });

    it('should correctly calculate threshold for rate=50 (50% rejection)', () => {
      const th = samplingNormalizer.calculateThresholdFromRate(50);
      expect(th).to.equal(36028797018963968n);
    });

    it('should correctly calculate threshold for rate=25 (75% rejection)', () => {
      const th = samplingNormalizer.calculateThresholdFromRate(25);
      expect(th).to.equal(54043195528445952n);
    });

    it('should correctly calculate threshold for rate=10 (90% rejection)', () => {
      const th = samplingNormalizer.calculateThresholdFromRate(10);
      expect(th).to.equal(64851834634135142n);
    });

    it('should correctly calculate threshold for rate=1 (99% rejection)', () => {
      const th = samplingNormalizer.calculateThresholdFromRate(1);
      expect(th).to.equal(71337018097548656n);
    });

    it('should correctly calculate threshold for rate=99 (1% rejection)', () => {
      const th = samplingNormalizer.calculateThresholdFromRate(99);
      expect(th).to.equal(720575940379279n);
    });

    it('should return 0n for invalid rates', () => {
      expect(samplingNormalizer.calculateThresholdFromRate(0)).to.equal(0n);
      expect(samplingNormalizer.calculateThresholdFromRate(101)).to.equal(0n);
      expect(samplingNormalizer.calculateThresholdFromRate(-5)).to.equal(0n);
      expect(samplingNormalizer.calculateThresholdFromRate(NaN)).to.equal(0n);
    });
  });

  describe('normalize', () => {
    it('should return undefined for null, undefined or non-object inputs', () => {
      expect(samplingNormalizer.normalize(null)).to.be.undefined;
      expect(samplingNormalizer.normalize(undefined)).to.be.undefined;
      expect(samplingNormalizer.normalize('invalid')).to.be.undefined;
      expect(samplingNormalizer.normalize(123)).to.be.undefined;
    });

    it('should normalize rate-based mode and derive threshold, type=1, precision=4', () => {
      expect(samplingNormalizer.normalize({ rate: 50 })).to.deep.equal({
        rate: 50,
        type: 1,
        threshold: '36028797018963968',
        precision: 4
      });

      expect(samplingNormalizer.normalize({ rate: 100 })).to.deep.equal({
        rate: 100,
        type: 1,
        threshold: '0',
        precision: 4
      });
    });

    it('should give precedence to rate over threshold, type, precision', () => {
      expect(
        samplingNormalizer.normalize({
          rate: 25,
          threshold: '999999',
          type: 0,
          precision: 14
        })
      ).to.deep.equal({
        rate: 25,
        type: 1,
        threshold: '54043195528445952',
        precision: 4
      });
    });

    it('should reject configuration when rate is invalid and no threshold is provided', () => {
      [0, 101, -1, 'invalid', NaN, {}].forEach(rate => {
        expect(samplingNormalizer.normalize({ rate }), `rate=${String(rate)}`).to.be.undefined;
      });
    });

    it('should fall back to threshold mode when rate is invalid but threshold is provided', () => {
      [0, 101, -1, 'invalid', NaN, {}].forEach(rate => {
        expect(
          samplingNormalizer.normalize({
            rate,
            type: 1,
            threshold: '36028797018963968',
            precision: 14
          }),
          `rate=${String(rate)}`
        ).to.deep.equal({
          type: 1,
          threshold: '36028797018963968',
          precision: 14
        });
      });
    });

    it('should normalize threshold-based mode when rate is not provided', () => {
      expect(
        samplingNormalizer.normalize({
          threshold: '36028797018963968',
          type: 1,
          precision: 14
        })
      ).to.deep.equal({
        type: 1,
        threshold: '36028797018963968',
        precision: 14
      });
    });

    it('should apply defaults for missing or invalid threshold-based properties', () => {
      expect(samplingNormalizer.normalize({})).to.deep.equal({
        type: 1,
        threshold: '0',
        precision: 4
      });

      expect(
        samplingNormalizer.normalize({
          type: 'INVALID',
          threshold: 'not-a-number',
          precision: 99
        })
      ).to.deep.equal({
        type: 1,
        threshold: '0',
        precision: 4
      });
    });
  });
});
