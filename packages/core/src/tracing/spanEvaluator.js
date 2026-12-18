/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const { applyFilter } = require('../util/spanFilter');
const { HTTP_SERVER_SPAN_NAME } = require('./spanNameMapper');
const samplingUtil = require('./samplingUtil');

/**
 * Unified span evaluation stage:
 *   cls -> spanEvaluator -> (1) ignoreEndpoints [spanFilter]
 *                        -> (2) sampling / TVM [samplingUtil]
 *                        -> decision for cls & downstream propagation
 *
 * @param {Object} params
 * @param {import('./cls').InstanaSpan} params.span
 * @param {import('./cls').InstanaSpan} [params.parentSpan]
 * @param {import('./w3c_trace_context/W3cTraceContext')} [params.w3cTraceContext]
 * @param {Object} [params.incomingHeaders]
 * @returns {{
 *   action: 'RECORD' | 'DROP' | 'IGNORE',
 *   sampled: boolean,
 *   sm: Object | null,
 *   inMetadata: { pr?: number, ty?: number } | null,
 *   otUpdate: { th?: string, rv?: string, stripTh?: boolean } | null
 * }}
 */
exports.evaluate = function evaluate({ span, parentSpan, w3cTraceContext, incomingHeaders }) {
  // 1. Evaluate ignoreEndpoints first so ignored endpoints never consume TVM/sampling budgets.
  const spanIsTraced = applyFilter(span);
  if (!spanIsTraced) {
    return {
      action: 'IGNORE',
      sampled: false,
      sm: null,
      inMetadata: null,
      otUpdate: null
    };
  }

  // 2. Reuse the trace-level decision of the active parent span for child spans.
  //    An unsampled parent (InstanaUnsampledSpan) always has shouldSuppressDownstream = true.
  if (parentSpan && !parentSpan.isIgnored) {
    const sampled = !parentSpan.shouldSuppressDownstream;
    return {
      action: sampled ? 'RECORD' : 'DROP',
      sampled,
      sm: null, // TODO: attach sm if needed on child spans
      inMetadata: null,
      otUpdate: null
    };
  }

  // TODO: Sampling per HTTP route will be implemented here. For HTTP entry spans (span.data.http), look up a
  //       route-specific sampling config (matched via http.operation and http.endpoints) and use it instead of the
  //       global sampling threshold when evaluating sampling below.
  if (span.n === HTTP_SERVER_SPAN_NAME && span.data?.http) {
    // TODO: Look up the route-specific sampling config for span.data.http (operation + endpoints).
  }

  // 3. Evaluate sampling / TVM for root or incoming-header spans.
  const samplingResult = samplingUtil.evaluateSampling({
    span,
    parentSpan,
    w3cTraceContext,
    incomingHeaders
  });

  return {
    action: samplingResult.sampled ? 'RECORD' : 'DROP',
    sampled: samplingResult.sampled,
    sm: samplingResult.sm,
    inMetadata: samplingResult.inMetadata,
    otUpdate: samplingResult.otUpdate
  };
};
