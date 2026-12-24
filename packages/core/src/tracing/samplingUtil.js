/*
 * (c) Copyright IBM Corp. 2026
 */

/* global BigInt */

'use strict';

// rv (randomness value) and th (threshold) are 56 bit values, that is 14 hex digits. A trace is sampled if rv >= th.
const HEX_DIGITS = 14;

/**
 * Takes the randomness value (rv) from a trace ID: the last 14 hex digits, for 64 bit and 128 bit trace IDs.
 *
 * @param {string} traceId
 * @returns {bigint}
 */
exports.extractRandomnessValue = function extractRandomnessValue(traceId) {
  return BigInt(`0x${traceId.slice(-HEX_DIGITS)}`);
};

/**
 * The sampling decision: sampled if rv >= threshold. A higher threshold means fewer sampled traces.
 *
 * @param {bigint} rv randomness value
 * @param {string | number | bigint} threshold decimal threshold, a string when produced by the config normalizer
 * @returns {boolean}
 */
exports.shouldSample = function shouldSample(rv, threshold) {
  return rv >= BigInt(threshold);
};

/**
 * The reverse of thresholdToHex: parses the threshold of an incoming ot key-value pair (1 to 14 hex digits, trailing
 * zeros might have been removed by the sender) into the decimal string that is reported as span.sm.th.
 *
 * @param {string} thresholdHex
 * @returns {string}
 */
exports.hexToThreshold = function hexToThreshold(thresholdHex) {
  return BigInt(`0x${thresholdHex.padEnd(HEX_DIGITS, '0')}`).toString();
};

/**
 * Renders the threshold for the ot key-value pair of tracestate: 14 hex digits, cut off (not rounded) after the
 * precision, trailing zeros removed as OpenTelemetry does. Examples: 50% is `8`, 99% with precision 4 is `028f`.
 *
 * @param {string | number | bigint} threshold decimal threshold
 * @param {number} precision number of hex digits, 1 to 14
 * @returns {string}
 */
exports.thresholdToHex = function thresholdToHex(threshold, precision) {
  const digits = BigInt(threshold).toString(16).padStart(HEX_DIGITS, '0').slice(0, precision);
  return digits.replace(/0+$/, '') || '0';
};
