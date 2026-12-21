/*
 * (c) Copyright IBM Corp. 2026
 */

/* global BigInt */

'use strict';

const { ENTRY } = require('./constants');
const { HTTP_SERVER_SPAN_NAME } = require('./spanNameMapper');
const { SAMPLING_TYPES, DEFAULT_SAMPLING_TYPE, DEFAULT_SAMPLING_PRECISION } = require('../util/constants');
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
 * (and might be updated later by TVM dynamically), so we do not cache the threshold but read it for every decision.
 * @param {import('../config').InstanaConfig} _config
 */
exports.activate = function activate(_config) {
  config = _config;
};

/**
 * @typedef {Object} SamplingDecision
 * @property {boolean} sampled
 * @property {{ s: number, th: string, p: number }} sm the span.sm metadata, for sampled traces
 * @property {string} thresholdHex threshold for the ot key-value pair in tracestate
 * @property {number} precision pr for the in key-value pair in tracestate
 * @property {number} type ty for the in key-value pair in tracestate
 */

/**
 * Evaluates whether a span that is about to start takes part in head-based sampling, and if so, makes the decision.
 * Only an HTTP entry span that starts a new trace is sampled. Returns null if there is nothing to decide (any other
 * span, or sampling is not active). The caller applies ignoreEndpoints first, an ignored span never gets here.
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
 * Makes the sampling decision for a trace that starts at this tracer (there is no upstream decision to respect).
 * Returns null if sampling is not active: it is not configured, the rate is 100% (the threshold is 0, everything is
 * sampled), or the sampling type is NONE. Then the tracer behaves as before.
 *
 * @param {string} traceId
 * @returns {SamplingDecision | null}
 */
function decideForNewTrace(traceId) {
  const sampling = config?.tracing?.sampling;
  if (!sampling || sampling.threshold == null || BigInt(sampling.threshold) === BigInt(0)) {
    return null;
  }
  const type = sampling.type != null ? sampling.type : DEFAULT_SAMPLING_TYPE;
  if (type === SAMPLING_TYPES.NONE) {
    return null;
  }
  const threshold = String(sampling.threshold);
  const precision = sampling.precision != null ? sampling.precision : DEFAULT_SAMPLING_PRECISION;
  return {
    sampled: samplingUtil.shouldSample(samplingUtil.extractRandomnessValue(traceId), threshold),
    sm: { s: type, th: threshold, p: precision },
    thresholdHex: samplingUtil.thresholdToHex(threshold, precision),
    precision,
    type
  };
}
