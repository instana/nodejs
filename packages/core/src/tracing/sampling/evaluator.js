/*
 * (c) Copyright IBM Corp. 2026
 */

/* global BigInt */

'use strict';

const { ENTRY } = require('../constants');
const { DEFAULT_SAMPLING_PRECISION, DEFAULT_SAMPLING_TYPE } = require('../../util/constants');
const { HTTP_SERVER_SPAN_NAME } = require('../spanNameMapper');
const samplingUtil = require('./util');

/** @type {import('../../config').InstanaConfig} */
let config;
/** @type {import('../../core').GenericLogger | undefined} */
let logger;

/**
 * @param {import('../../config').InstanaConfig} _config
 */
exports.init = function init(_config) {
  config = _config;
  logger = _config.logger;
};

/**
 * @param {import('../../config').InstanaConfig} _config
 */
exports.activate = function activate(_config) {
  config = _config;
  logger = _config.logger;
};

/**
 * @typedef {Object} SampledDecision
 * @property {true} sampled
 * @property {{ s: number, th: string, p: number }} sm the span.sm metadata for the backend (type, threshold, precision)
 * @property {string} [thresholdHex] threshold for the ot key-value pair in tracestate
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
 * Makes the sampling decision for a span that is about to start. Only an HTTP server entry span makes a decision, all
 * other spans follow the decision of their trace. An entry span that starts a new trace is decided locally, an entry
 * span that continues a trace from another service respects the upstream decision (it only gets a SamplingDecision to
 * report the sampling details, and is always sampled, since spans for unsampled traces are never started). Every other
 * span with a parent span reports the same sampling details (span.sm) as its parent span.
 *
 * Use cases:
 * - We start the trace (no span.p): we decide. This is the only case that can return "unsampled".
 * - Upstream did not sample (X-INSTANA-L: 0 or traceparent flag 00): the request is suppressed before startSpan, so
 *   we never get here.
 * - Upstream sampled and sent th (tracestate): we return a sampled decision, only to report and forward the details.
 * - Upstream sampled without th: nothing to report, we return null.
 *
 * @param {import('../../core').InstanaBaseSpan} span
 * @param {import('../../core').InstanaBaseSpan | undefined} parentSpan
 * @param {import('../w3c_trace_context/W3cTraceContext')} [w3cTraceContext] the incoming W3C trace context
 * @returns {SamplingDecision | null}
 */
exports.evaluate = function evaluate(span, parentSpan, w3cTraceContext) {
  if (span.k === ENTRY && span.n === HTTP_SERVER_SPAN_NAME) {
    return span.p ? continueTrace(w3cTraceContext) : decideForNewTrace(span.t);
  }
  const parentSm = parentSpan && parentSpan.sm;
  if (parentSm) {
    return { sampled: true, sm: parentSm, precision: parentSm.p, type: parentSm.s };
  }
  return null;
};

/**
 * The upstream service has sampled the trace. An unsampled trace will be suppressed at instrumentation itself.
 * @param {import('../w3c_trace_context/W3cTraceContext')} [w3cTraceContext]
 * @returns {SamplingDecision | null}
 */
function continueTrace(w3cTraceContext) {
  // NOTE: There is no Instana headers for threshold etc.
  // We only use W3C headers and thats why we only have to check Otel here.
  const thresholdHex = w3cTraceContext && w3cTraceContext.getOtelThreshold();
  if (!w3cTraceContext || !thresholdHex) {
    return null;
  }
  const precision =
    w3cTraceContext.instanaPrecision != null ? w3cTraceContext.instanaPrecision : DEFAULT_SAMPLING_PRECISION;
  const type =
    w3cTraceContext.instanaSamplingType != null ? w3cTraceContext.instanaSamplingType : DEFAULT_SAMPLING_TYPE;
  return {
    sampled: true,
    sm: { s: type, th: samplingUtil.parseOtelThreshold(thresholdHex), p: precision },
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
  if (!sampling) {
    return null;
  }
  const threshold = /** @type {string} */ (sampling.threshold);
  // A threshold of 0 (a rate of 100%) samples every trace, there is nothing to decide and nothing to describe.
  if (BigInt(threshold) === BigInt(0)) {
    return null;
  }
  const randomValue = samplingUtil.extractRandomnessValue(traceId);
  if (!samplingUtil.shouldSample(randomValue, threshold)) {
    if (logger && typeof logger.trace === 'function') {
      logger.trace(
        `Sampling decision: trace ${traceId} was not sampled (randomness value: 0x${randomValue.toString(
          16
        )}, threshold: 0x${BigInt(threshold).toString(16)}).`
      );
    }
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
