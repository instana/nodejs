/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const { applyFilter } = require('../util/spanFilter');
const samplingUtil = require('./samplingUtil');

/** @type {boolean | undefined} */
let ignoreEndpointsDisableDownStreamSuppression;

/**
 * @param {import('../config').InstanaConfig} config
 */
exports.init = function init(config) {
  ignoreEndpointsDisableDownStreamSuppression = config?.tracing?.ignoreEndpointsDisableSuppression;
};

/**
 * @param {import('../config').InstanaConfig} config
 */
exports.activate = function activate(config) {
  ignoreEndpointsDisableDownStreamSuppression = config?.tracing?.ignoreEndpointsDisableSuppression;
};

/**
 * @param {import('../config').InstanaConfig} config
 */
exports.updateConfig = function updateConfig(config) {
  ignoreEndpointsDisableDownStreamSuppression = config?.tracing?.ignoreEndpointsDisableSuppression;
};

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
 * @param {boolean} [params.clsSamplingDecision]
 * @returns {{
 *   action: 'RECORD' | 'DROP' | 'IGNORE',
 *   sampled: boolean,
 *   suppressDownstream: boolean,
 *   sm: Object | null,
 *   inMetadata: { pr?: number, ty?: number } | null,
 *   otUpdate: { th?: string, rv?: string, stripTh?: boolean } | null
 * }}
 */
exports.evaluate = function evaluate({ span, parentSpan, w3cTraceContext, incomingHeaders, clsSamplingDecision }) {
  // 1. Evaluate ignoreEndpoints first so ignored endpoints never consume TVM/sampling budgets.
  const spanIsTraced = applyFilter(span);
  if (!spanIsTraced) {
    return {
      action: 'IGNORE',
      sampled: false,
      suppressDownstream: !ignoreEndpointsDisableDownStreamSuppression,
      sm: null,
      inMetadata: null,
      otUpdate: null
    };
  }

  // 2. Reuse active trace-level decision for child spans in the same async context.
  if (typeof clsSamplingDecision === 'boolean') {
    return {
      action: clsSamplingDecision ? 'RECORD' : 'DROP',
      sampled: clsSamplingDecision,
      suppressDownstream: !clsSamplingDecision,
      sm: null, // TODO: attach sm if needed on child spans
      inMetadata: null,
      otUpdate: null
    };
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
    suppressDownstream: !samplingResult.sampled,
    sm: samplingResult.sm,
    inMetadata: samplingResult.inMetadata,
    otUpdate: samplingResult.otUpdate
  };
};
