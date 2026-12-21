/*
 * (c) Copyright IBM Corp. 2026
 */

/* global BigInt */

'use strict';

const { SAMPLING_TYPES, DEFAULT_SAMPLING_TYPE, DEFAULT_SAMPLING_PRECISION } = require('../util/constants');

// The randomness value (rv) and the threshold (th) are 56 bit values, that is 14 hex digits.
const HEX_DIGITS = 14;
const ZERO = BigInt(0);

/** @type {import('../config').InstanaConfig} */
let config;

/**
 * @param {import('../config').InstanaConfig} _config
 */
exports.init = function init(_config) {
  config = _config;
};

/**
 * The agent configuration is merged into the config object in place when the agent connection has been established
 * (and might be updated later), so we deliberately do not cache the threshold but read it for every decision.
 * @param {import('../config').InstanaConfig} _config
 */
exports.activate = function activate(_config) {
  config = _config;
};

/**
 * Extracts the randomness value (rv) from a trace ID: the least-significant 56 bits (last 14 hex digits).
 *
 * @param {string} traceId
 * @returns {bigint}
 */
exports.extractRandomnessValue = function extractRandomnessValue(traceId) {
  return BigInt(`0x${traceId.slice(-HEX_DIGITS)}`);
};

/**
 * Sampling decision: a trace is sampled if rv >= threshold.
 *
 * @param {bigint} rv randomness value
 * @param {string | number | bigint} threshold decimal threshold, a string when produced by the config normalizer
 * @returns {boolean}
 */
exports.shouldSample = function shouldSample(rv, threshold) {
  return rv >= BigInt(threshold);
};

/**
 * Renders a threshold for the ot key-value pair in tracestate. The threshold is truncated (not rounded) to the number
 * of hex digits given by the precision, then trailing zeros are removed, as OpenTelemetry does. For example, a rate of
 * 50% (0x80000000000000) is `8` and a rate of 99% (0x028f5c28f5c28f) with precision 4 is `028f`. At least one digit
 * is kept.
 *
 * @param {string | number | bigint} threshold decimal threshold
 * @param {number} precision number of hex digits, 1 to 14
 * @returns {string}
 */
exports.thresholdToHex = function thresholdToHex(threshold, precision) {
  const digits = BigInt(threshold).toString(16).padStart(HEX_DIGITS, '0').slice(0, precision);
  return digits.replace(/0+$/, '') || '0';
};

/**
 * Parses a threshold from the ot key-value pair in tracestate. Senders might strip trailing zeros, so the value can
 * have 1 to 14 hex digits, it is right-padded with zeros to 14 digits.
 *
 * @param {string} hex
 * @returns {string} the decimal threshold
 */
exports.hexToThreshold = function hexToThreshold(hex) {
  return BigInt(`0x${hex.padEnd(HEX_DIGITS, '0')}`).toString();
};

/**
 * @typedef {Object} SamplingParameters
 * @property {string} threshold decimal threshold
 * @property {number} type
 * @property {number} precision
 */

/**
 * Returns the sampling parameters or null if there is nothing to do: sampling is not configured, a rate of 100% (the
 * threshold is 0 then, everything is sampled), or the sampling type is NONE. In these cases the tracer behaves exactly
 * as if sampling was not implemented.
 *
 * @returns {SamplingParameters | null}
 */
function getSamplingParameters() {
  const sampling = config?.tracing?.sampling;
  if (!sampling || sampling.threshold == null || BigInt(sampling.threshold) === ZERO) {
    return null;
  }
  const type = sampling.type != null ? sampling.type : DEFAULT_SAMPLING_TYPE;
  if (type === SAMPLING_TYPES.NONE) {
    return null;
  }
  return {
    threshold: String(sampling.threshold),
    type,
    precision: sampling.precision != null ? sampling.precision : DEFAULT_SAMPLING_PRECISION
  };
}

/**
 * @typedef {Object} SamplingDecision
 * @property {boolean} sampled
 * @property {{ s: number, th: string, p: number }} sm the span.sm metadata, for sampled traces
 * @property {string} thresholdHex threshold to put into the ot key-value pair in tracestate
 * @property {number} precision value for pr in the in key-value pair in tracestate
 * @property {number} type value for ty in the in key-value pair in tracestate
 */

/**
 * Makes the sampling decision for a trace that starts at this tracer (there is no upstream decision to respect).
 *
 * @param {string} traceId
 * @returns {SamplingDecision | null} null if sampling is not active (everything is sampled, nothing is added)
 */
exports.decideForNewTrace = function decideForNewTrace(traceId) {
  const parameters = getSamplingParameters();
  if (!parameters) {
    return null;
  }
  const { threshold, type, precision } = parameters;
  return {
    sampled: exports.shouldSample(exports.extractRandomnessValue(traceId), threshold),
    sm: { s: type, th: threshold, p: precision },
    thresholdHex: exports.thresholdToHex(threshold, precision),
    precision,
    type
  };
};

/**
 * Derives the span.sm metadata for a trace that has been sampled upstream. The upstream decision is always respected,
 * it is never made again. span.sm is only added if the upstream sent a threshold in the ot key-value pair in
 * tracestate.
 *
 * @param {string | undefined} otelThresholdHex the th value of the incoming ot key-value pair
 * @param {number | undefined} precision pr of the incoming in key-value pair
 * @param {number | undefined} type ty of the incoming in key-value pair
 * @returns {{ sm: { s: number, th: string, p: number }, precision: number, type: number } | null}
 */
exports.fromUpstreamThreshold = function fromUpstreamThreshold(otelThresholdHex, precision, type) {
  if (!otelThresholdHex) {
    return null;
  }
  const p = precision != null ? precision : DEFAULT_SAMPLING_PRECISION;
  const s = type != null ? type : DEFAULT_SAMPLING_TYPE;
  return {
    sm: { s, th: exports.hexToThreshold(otelThresholdHex), p },
    precision: p,
    type: s
  };
};
