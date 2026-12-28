/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const { ENTRY } = require('../constants');
const { HTTP_SERVER_SPAN_NAME } = require('../spanNameMapper');
const samplingUtil = require('./util');

/** @type {import('../../config').InstanaConfig} */
let config;

/**
 * @param {import('../../config').InstanaConfig} _config
 */
exports.init = function init(_config) {
  config = _config;
};

/**
 * @param {import('../../config').InstanaConfig} _config
 */
exports.activate = function activate(_config) {
  config = _config;
};

/**
 * @typedef {Object} SampledDecision
 * @property {true} sampled
 * @property {{ s: number, th: string, p: number }} sm the span.sm metadata for the backend (type, threshold, precision)
 * @property {string} thresholdHex threshold for the ot key-value pair in tracestate
 * @property {number} precision pr for the in key-value pair in tracestate
 * @property {number} type ty for the in key-value pair in tracestate
 */

/**
 * @typedef {Object} UnsampledDecision
 * @property {false} sampled
 */

/**
 * @typedef {SampledDecision | UnsampledDecision} SamplingDecision
 */

/**
 * Makes the sampling decision for a span that is about to start. Only an HTTP server entry span that starts a new trace
 * gets a decision, all other spans follow the decision of their trace.
 *
 * @param {import('../../core').InstanaBaseSpan} span
 * @param {import('../../core').InstanaBaseSpan} [parentSpan]
 * @returns {SamplingDecision | null}
 */
exports.evaluate = function evaluate(span, parentSpan) {
  if (span.k === ENTRY && span.n === HTTP_SERVER_SPAN_NAME && !parentSpan && !span.p) {
    return decideForNewTrace(span.t);
  }
  return null;
};

/**
 * @param {string} traceId
 * @returns {SamplingDecision | null}
 */
function decideForNewTrace(traceId) {
  const sampling = config.tracing.sampling;
  if (!sampling) {
    return null;
  }
  const threshold = /** @type {string} */ (sampling.threshold);
  if (!samplingUtil.shouldSample(samplingUtil.extractRandomnessValue(traceId), threshold)) {
    return { sampled: false };
  }

  // The remaining values are only needed for sampled traces.
  const { type, precision } = sampling;
  return {
    sampled: true,
    sm: { s: type, th: threshold, p: precision },
    thresholdHex: samplingUtil.formatOtelThreshold(threshold, precision),
    precision,
    type
  };
}
