/*
 * (c) Copyright IBM Corp. 2026
 */

/* global BigInt */

'use strict';

/** @type {string | number | bigint | undefined} */
let samplingThreshold;
/** @type {number} */
let samplingPrecision = 4;
/** @type {number} */
let samplingType = 1;
/** @type {boolean} */
let disableW3cSampledFlagInheritance = false;

/**
 * @param {import('../config').InstanaConfig} config
 */
exports.init = function init(config) {
  applyConfig(config);
};

/**
 * @param {import('../config').InstanaConfig} config
 */
exports.activate = function activate(config) {
  applyConfig(config);
};

/**
 * @param {import('../config').InstanaConfig} config
 */
exports.updateConfig = function updateConfig(config) {
  applyConfig(config);
};

/**
 * @param {import('../config').InstanaConfig} config
 */
function applyConfig(config) {
  const samplingCfg = config?.tracing?.sampling;
  samplingThreshold = samplingCfg?.threshold;
  samplingPrecision = samplingCfg?.precision ?? 4;
  samplingType = samplingCfg?.type ?? 1;
  disableW3cSampledFlagInheritance = Boolean(config?.tracing?.disableW3cSampledFlagInheritance);
}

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
 * @returns {boolean}
 */
exports.isSamplingConfigured = function isSamplingConfigured() {
  // TODO: Sampling per HTTP route: also return true when route-specific sampling rules are configured, even if no
  //       global threshold is set (used by cls.applyUnsampledTraceContext).
  return samplingThreshold != null;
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

/**
 * Sampling threshold precedence (see also spanEvaluator.evaluate):
 *   1. ignoreEndpoints (spanFilter) runs first and ignored spans never reach sampling.
 *   2. A matching HTTP route sampling rule (TODO: not implemented yet) overrides the global threshold.
 *   3. Otherwise the global sampling threshold applies.
 *
 * Evaluates sampling across the 3 trace-origin scenarios:
 *   1. New Trace (no incoming traceparent or X-INSTANA-T/S)
 *   2. Continuing from OpenTelemetry (traceparent + ot in tracestate)
 *   3. Continuing from Instana (X-INSTANA-T/S + in in tracestate)
 *
 * @param {Object} params
 * @param {import('./cls').InstanaSpan} params.span
 * @param {import('./cls').InstanaSpan} [params.parentSpan]
 * @param {import('./w3c_trace_context/W3cTraceContext')} [params.w3cTraceContext]
 * @param {Object} [params.incomingHeaders]
 * @returns {{
 *   sampled: boolean,
 *   sm: Object | null,
 *   inMetadata: { pr?: number, ty?: number } | null,
 *   otUpdate: { th?: string, rv?: string, stripTh?: boolean } | null
 * }}
 */
exports.evaluateSampling = function evaluateSampling({ span, parentSpan, w3cTraceContext, incomingHeaders }) {
  // TODO: Sampling per HTTP route: resolve the effective threshold once here, for HTTP server spans
  //       (span.n === HTTP_SERVER_SPAN_NAME), from the matching route rule (http.operation + http.endpoints) or else
  //       the global samplingThreshold. Scenarios 1 and 3 below must then use that resolved threshold instead of
  //       reading samplingThreshold directly. Route templates (http.path_tpl) are not available at this point, since
  //       frameworks set them after the span has started.
  // Fast-path when no sampling threshold is configured and no upstream unsampled context exists.
  // TODO: Sampling per HTTP route: this fast-path must not be taken when route-specific rules are configured.
  if (samplingThreshold == null && !w3cTraceContext && !incomingHeaders) {
    return { sampled: true, sm: null, inMetadata: null, otUpdate: null };
  }

  const hasInstanaUpstream = Boolean(incomingHeaders?.traceId || span.p || parentSpan);
  const hasOtelTraceContext = Boolean(!hasInstanaUpstream && w3cTraceContext?.traceParentValid);

  // --- Scenario 1: Starting a New Trace (no incoming context) ---
  // TODO: Sampling per HTTP route: use the route-specific threshold here (and in sm/otUpdate th) when a rule matches.
  if (!hasInstanaUpstream && !hasOtelTraceContext) {
    if (samplingThreshold == null) {
      return { sampled: true, sm: null, inMetadata: null, otUpdate: null };
    }

    const rv = exports.extractRandomnessValue(span.t);
    const sampled = exports.shouldSample(rv, samplingThreshold);
    const th = String(samplingThreshold);

    return {
      sampled,
      sm: sampled ? { s: samplingType, th, p: samplingPrecision } : null,
      inMetadata: { pr: samplingPrecision, ty: samplingType },
      // TODO: include rv in otUpdate only when explicit external randomness (not derived from traceId) is used
      otUpdate: { th }
    };
  }

  // --- Scenario 2: Continuing a Trace from OpenTelemetry ---
  if (hasOtelTraceContext) {
    // Priority: X-INSTANA-L > traceparent.sampled
    const hasInstanaLevel = typeof incomingHeaders?.level === 'string';
    const sampled = hasInstanaLevel ? incomingHeaders.level.indexOf('0') !== 0 : Boolean(w3cTraceContext.sampled);

    const otTh = w3cTraceContext.otelThreshold;
    const hasOtTh = otTh != null;

    return {
      sampled,
      // Only attach span.sm when sampled=true AND ot.th is present
      sm: sampled && hasOtTh ? { s: 1, th: otTh, p: 4 } : null,
      // Add pr:4, ty:1 to `in` only when ot.th is present
      inMetadata: hasOtTh ? { pr: 4, ty: 1 } : null,
      // Never generate a new rv; only strip th when disable-w3c-sampled-flag-inheritance is enabled
      otUpdate: disableW3cSampledFlagInheritance ? { stripTh: true } : null
    };
  }

  // --- Scenario 3: Continuing a Trace from Instana ---
  // TODO: Sampling per HTTP route: decide whether a route rule applies to continued traces, and if so, whether it
  //       takes precedence over the upstream ot.th used for `th` below.
  const hasInstanaLevel = typeof incomingHeaders?.level === 'string';
  const sampled = hasInstanaLevel
    ? incomingHeaders.level.indexOf('0') !== 0
    : w3cTraceContext?.sampled !== false;
  const pr = w3cTraceContext?.instanaPrecision;
  const ty = w3cTraceContext?.instanaSamplingType;
  const th = w3cTraceContext?.otelThreshold ?? (samplingThreshold != null ? String(samplingThreshold) : undefined);

  return {
    sampled,
    sm: sampled && th != null ? { s: ty ?? 1, th, p: pr ?? 4 } : null,
    inMetadata: pr != null || ty != null ? { pr, ty } : null,
    // Preserve ot unchanged
    otUpdate: null
  };
};
