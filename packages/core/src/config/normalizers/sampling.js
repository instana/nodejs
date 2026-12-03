/*
 * (c) Copyright IBM Corp. 2026
 */

/* global BigInt */

'use strict';

const {
  DEFAULT_SAMPLING_TYPE,
  DEFAULT_SAMPLING_THRESHOLD,
  DEFAULT_SAMPLING_PRECISION,
  MAX_56_BIT_VALUE
} = require('../../util/constants');
const validators = require('../validator');

/** @type {import('../../core').GenericLogger} */
let logger;

const ZERO_BIGINT = BigInt(0);
const HUNDRED_BIGINT = BigInt(100);

/**
 * @param {import('../../config').InstanaConfig} _config
 */
exports.init = function init(_config) {
  logger = _config.logger;
};

/**
 * Calculates threshold from rate percentage using OpenTelemetry probabilistic sampling formula:
 * th = (2^56 * (100 - rate)) / 100
 *
 * @param {number} rate Sampling rate (1-100)
 * @returns {bigint}
 */
exports.calculateThresholdFromRate = function calculateThresholdFromRate(rate) {
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate < 1 || rate > 100) {
    return ZERO_BIGINT;
  }
  const rejectionPct = BigInt(100 - Math.floor(rate));
  return (MAX_56_BIT_VALUE * rejectionPct) / HUNDRED_BIGINT;
};

/**
 * Normalizes sampling configuration from user config or agent config.
 *
 * Mode 2: Sampling-rate-based (Takes precedence):
 * When rate is provided, threshold is calculated from rate, type is set to 1 (Random),
 * and precision is set to 4. If rate is invalid, the sampling configuration is rejected.
 *
 * Mode 1: Threshold-based (TVM / internal use):
 * When rate is omitted, threshold, type and precision are normalized with defaults
 * (type: 1, threshold: '0', precision: 4).
 *
 * @param {import('../types').SamplingConfig} [rawSampling]
 * @returns {import('../types').SamplingConfig | undefined}
 */
exports.normalize = function normalize(rawSampling) {
  if (!rawSampling || typeof rawSampling !== 'object') {
    return undefined;
  }

  // An explicitly provided valid rate selects the rate-based mode and takes precedence.
  if (rawSampling.rate != null) {
    const rate = validators.samplingRateValidator(rawSampling.rate);
    if (rate !== undefined) {
      return {
        rate,
        type: DEFAULT_SAMPLING_TYPE,
        threshold: exports.calculateThresholdFromRate(rate).toString(),
        precision: DEFAULT_SAMPLING_PRECISION
      };
    }

    logger?.warn(
      `[config] Invalid tracing.sampling.rate: ${JSON.stringify(rawSampling.rate)}. ` +
        'The rate must be an integer between 1 and 100.'
    );

    // If rate is invalid and no threshold, type or precision is configured, reject the sampling configuration.
    if (rawSampling.threshold == null && rawSampling.type == null && rawSampling.precision == null) {
      return undefined;
    }
  }

  // Mode 1: Threshold-based (TVM / internal use, or fallback when rate is invalid)
  const type = validators.samplingTypeValidator(rawSampling.type);
  const threshold = validators.samplingThresholdValidator(rawSampling.threshold);
  const precision = validators.samplingPrecisionValidator(rawSampling.precision);

  return {
    type: type !== undefined ? type : DEFAULT_SAMPLING_TYPE,
    threshold: threshold !== undefined ? threshold : DEFAULT_SAMPLING_THRESHOLD,
    precision: precision !== undefined ? precision : DEFAULT_SAMPLING_PRECISION
  };
};
