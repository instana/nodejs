/*
 * (c) Copyright IBM Corp. 2026
 */

/* global BigInt */

'use strict';

const { ENTRY } = require('./constants');
const { HTTP_SERVER_SPAN_NAME } = require('./spanNameMapper');
const samplingUtil = require('./samplingUtil');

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
 * (and might be updated later), so we do not cache the threshold but read it for every decision.
 * @param {import('../config').InstanaConfig} _config
 */
exports.activate = function activate(_config) {
  config = _config;
};

/**
 * @typedef {Object} SamplingDecision
 * @property {boolean} sampled
 * @property {{ s: number, th: string, p: number }} sm the span.sm metadata for the backend (type, threshold, precision)
 * @property {string} thresholdHex threshold for the ot key-value pair in tracestate
 * @property {number} precision pr for the in key-value pair in tracestate
 * @property {number} type ty for the in key-value pair in tracestate
 */

/**
 * Makes the sampling decision for a span that is about to start. Only an HTTP server entry span that starts a new trace
 * gets a decision, all other spans follow the decision of their trace. Returns null if there is nothing to decide, or
 * if sampling is not active. The caller applies ignoreEndpoints first, an ignored span never gets here.
 *
 * @param {import('../core').InstanaBaseSpan} span
 * @param {import('../core').InstanaBaseSpan} [parentSpan]
 * @returns {SamplingDecision | null}
 */
exports.evaluate = function evaluate(span, parentSpan) {
  if (span.k === ENTRY && span.n === HTTP_SERVER_SPAN_NAME && !parentSpan && !span.p) {
    return decideForNewTrace(span.t);
  }
  return null;
};

/**
 * Returns null if sampling is not active (nothing configured, or a rate of 100%, which is a threshold of 0), then the
 * tracer behaves as before.
 *
 * @param {string} traceId
 * @returns {SamplingDecision | null}
 */
function decideForNewTrace(traceId) {
  const sampling = config?.tracing?.sampling;
  // If there is a sampling config, the config normalizer has already set type, threshold and precision.
  if (!sampling || BigInt(sampling.threshold) === BigInt(0)) {
    return null;
  }
  const { type, precision } = sampling;
  const threshold = String(sampling.threshold);
  return {
    sampled: samplingUtil.shouldSample(samplingUtil.extractRandomnessValue(traceId), threshold),
    sm: { s: type, th: threshold, p: precision },
    thresholdHex: samplingUtil.thresholdToHex(threshold, precision),
    precision,
    type
  };
}
