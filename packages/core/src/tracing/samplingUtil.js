/*
 * (c) Copyright IBM Corp. 2026
 */

/* global BigInt */

'use strict';

/** @type {string | number | bigint | undefined} */
let samplingThreshold;

/**
 * @param {import('../config').InstanaConfig} config
 */
exports.init = function init(config) {
  samplingThreshold = config?.tracing?.sampling?.threshold;
};

/**
 * @param {import('../config').InstanaConfig} config
 */
exports.activate = function activate(config) {
  samplingThreshold = config?.tracing?.sampling?.threshold;
};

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

/**
 * @param {string} traceId
 * @returns {boolean} true if sampling is configured and the trace is not selected by it
 */
exports.isRejected = function isRejected(traceId) {
  return (
    samplingThreshold != null && !exports.shouldSample(exports.extractRandomnessValue(traceId), samplingThreshold)
  );
};
