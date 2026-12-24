/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const { ENTRY } = require('./constants');
const {
  DEFAULT_SAMPLING_PRECISION: DEFAULT_PRECISION,
  DEFAULT_SAMPLING_TYPE: DEFAULT_TYPE
} = require('../util/constants');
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
 * @property {string} [thresholdHex] threshold for the ot key-value pair in tracestate, not set when the ot key-value
 * pair of an incoming trace must be forwarded unchanged
 * @property {number} precision pr for the in key-value pair in tracestate
 * @property {number} type ty for the in key-value pair in tracestate
 */

/**
 * Makes the sampling decision for a span that is about to start. Only an HTTP server entry span gets a decision, all
 * other spans follow the decision of their trace. An entry span that starts a new trace is decided locally, an entry
 * span that continues a trace from another service respects the upstream decision (it only gets a SamplingDecision to
 * report the sampling details, and is always sampled, since spans for unsampled traces are never started).
 *
 * @param {import('../core').InstanaBaseSpan} span
 * @param {import('../core').InstanaBaseSpan} [parentSpan]
 * @param {import('./w3c_trace_context/W3cTraceContext')} [w3cTraceContext] the incoming W3C trace context
 * @returns {SamplingDecision | null}
 */
exports.evaluate = function evaluate(span, parentSpan, w3cTraceContext) {
  if (span.k === ENTRY && span.n === HTTP_SERVER_SPAN_NAME && !parentSpan) {
    return span.p ? continueTrace(w3cTraceContext) : decideForNewTrace(span.t);
  }
  return null;
};

/**
 * The upstream service has sampled the trace. The threshold (th) comes from the ot key-value pair, without it (the
 * upstream tracer does not do sampling with a threshold) there is nothing to report. The precision (pr) and type (ty)
 * come from the in key-value pair, a trace that did not start at an Instana tracer has none, then the defaults apply.
 *
 * @param {import('./w3c_trace_context/W3cTraceContext')} [w3cTraceContext]
 * @returns {SamplingDecision | null}
 */
function continueTrace(w3cTraceContext) {
  const thresholdHex = w3cTraceContext && w3cTraceContext.getOtelThreshold();
  if (!w3cTraceContext || !thresholdHex) {
    return null;
  }
  const precision = w3cTraceContext.instanaPrecision != null ? w3cTraceContext.instanaPrecision : DEFAULT_PRECISION;
  const type = w3cTraceContext.instanaSamplingType != null ? w3cTraceContext.instanaSamplingType : DEFAULT_TYPE;
  return {
    sampled: true,
    sm: { s: type, th: samplingUtil.hexToThreshold(thresholdHex), p: precision },
    precision,
    type
  };
}

/**
 * @param {string} traceId
 * @returns {SamplingDecision | null}
 */
function decideForNewTrace(traceId) {
  const sampling = config.tracing.sampling;
  // If there is a sampling config, the config normalizer has already validated it and set it
  if (!sampling) {
    return null;
  }
  const { type, precision } = sampling;
  const threshold = /** @type {string} */ (sampling.threshold);
  return {
    sampled: samplingUtil.shouldSample(samplingUtil.extractRandomnessValue(traceId), threshold),
    sm: { s: type, th: threshold, p: precision },
    thresholdHex: samplingUtil.thresholdToHex(threshold, precision),
    precision,
    type
  };
}
