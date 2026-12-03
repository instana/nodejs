/*
 * (c) Copyright IBM Corp. 2026
 */

/* global BigInt */

'use strict';

/**
 * Extracts the randomness value (rv) from a trace ID: the least-significant 56 bits (last 14 hex digits).
 *
 * @param {string} traceId
 * @returns {bigint}
 */
exports.extractRandomnessValue = function extractRandomnessValue(traceId) {
  return BigInt(`0x${traceId.slice(-14)}`);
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
