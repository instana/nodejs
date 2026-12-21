/*
 * (c) Copyright IBM Corp. 2021
 * (c) Copyright Instana Inc. and contributors 2020
 */

'use strict';

const constants = require('../constants');
const leftPad = require('../leftPad');
const tracingUtil = require('../tracingUtil');

const VERSION00 = '00';
const LEFT_PAD_16 = '0000000000000000';

// Prefix of the "ot" member in the tracestate header. The ot member carries the OpenTelemetry sampling threshold (th)
const OTEL_TRACESTATE_PREFIX = 'ot=';
// th: 1 to 14 lowercase hex digits (56 bit), trailing zeros might have been stripped by the sender.
const OTEL_THRESHOLD_REGEX = /^[0-9a-f]{1,14}$/;

// See https://www.w3.org/TR/trace-context-2/#trace-flags for details on the bitmasks.
const SAMPLED_BITMASK = 0b1;
const RANDOM_TRACE_ID_BITMASK = 0b10;

function W3cTraceContext() {
  // whether the traceparent header is valid
  this.traceParentValid = false;
  // the trace context specification version from the traceparent header
  this.version = undefined;
  // the trace id from the traceparent header
  this.traceParentTraceId = undefined;
  // the parent id from the traceparent header
  this.traceParentParentId = undefined;
  // the sampled flag from the traceparent header
  this.sampled = undefined;
  // the random trace ID flag from the traceparent header
  this.randomTraceId = undefined;

  // whether the tracestate header is valid
  this.traceStateValid = false;
  // the non-Instana key-value pairs that come before the in key-value pair
  this.traceStateHead = undefined;
  // the trace ID from the in key-value pair from the tracestate header
  this.instanaTraceId = undefined;
  // the parent ID from the in key-value pair from the tracestate header
  this.instanaParentId = undefined;
  // The sampling precision (pr) from the in key-value pair (in=<traceId>;<spanId>;pr:4;ty:1).
  // It is the number of hex digits (1 to 14) of the sampling threshold. It is reported as span.sm.p.
  // Undefined if the in key-value pair has no pr, for example when the trace did not start at an Instana tracer.
  this.instanaPrecision = undefined;
  // The sampling type (ty) from the in key-value pair. It is the sampling algorithm that was used.
  // Only Instana has a type, OpenTelemetry does not (ot only has th and rv). Currently only 1 (random sampling) exists,
  // the TVM and the backend might add more later.
  // The tracer does not decide anything based on it. It forwards it and reports it as span.sm.s.
  // Undefined if the in key-value pair has no ty, for example when the trace did not start at an Instana tracer.
  this.instanaSamplingType = undefined;
  // the non-Instana key-value pairs that come after the in key-value pair
  this.traceStateTail = undefined;
}

/**
 * @param {string} instanaTraceId
 * @param {string} instanaParentId
 * @param {boolean | *} sampled
 * @returns {W3cTraceContext}
 */
W3cTraceContext.fromInstanaIds = function fromInstanaIds(instanaTraceId, instanaParentId, sampled) {
  const paddedTraceId = instanaTraceId.length === 16 ? LEFT_PAD_16 + instanaTraceId : instanaTraceId;
  sampled = typeof sampled === 'boolean' ? sampled : true;
  const traceContext = new W3cTraceContext();
  traceContext.traceParentValid = true;
  traceContext.version = VERSION00;
  traceContext.traceParentTraceId = paddedTraceId;
  traceContext.traceParentParentId = instanaParentId;
  traceContext.sampled = sampled;
  // Instana tracers always generate trace IDs randomly, so we can confidently set this flag.
  traceContext.randomTraceId = true;

  traceContext.traceStateValid = true;
  traceContext.instanaTraceId = instanaTraceId;
  traceContext.instanaParentId = instanaParentId;

  return traceContext;
};

/**
 * @param {string} otelTraceId
 * @param {string} otelParentId
 * @param {boolean | *} sampled
 * @returns {W3cTraceContext}
 */
W3cTraceContext.fromOtelIds = function fromOtelIds(otelTraceId, otelParentId, sampled) {
  const traceContext = new W3cTraceContext();
  traceContext.traceParentValid = true;
  traceContext.version = VERSION00;
  traceContext.traceParentTraceId = otelTraceId;
  traceContext.traceParentParentId = otelParentId;
  traceContext.sampled = sampled;
  return traceContext;
};

/**
 * @param {string} traceId
 * @param {string} parentId
 * @returns
 */
W3cTraceContext.createEmptyUnsampled = function createEmptyUnsampled(traceId, parentId) {
  const paddedTraceId = traceId.length === 16 ? LEFT_PAD_16 + traceId : traceId;
  const traceContext = new W3cTraceContext();
  traceContext.traceParentValid = true;
  traceContext.version = VERSION00;
  traceContext.traceParentTraceId = paddedTraceId;
  traceContext.traceParentParentId = parentId;
  traceContext.sampled = false;
  // We always generate a new trace IDs randomly for this case, so we can confidently set this flag.
  traceContext.randomTraceId = true;
  traceContext.traceStateValid = true;
  return traceContext;
};

/**
 * @returns {string}
 */
W3cTraceContext.prototype.renderTraceParent = function renderTraceParent() {
  if (!this.traceParentValid) {
    return '';
  }
  // Since we only support version 00, we must always downgrade to 00 if we have updated any value.
  return `00-${this.traceParentTraceId}-${this.traceParentParentId}-${this.renderFlags()}`;
};

/**
 * @returns {string}
 */
W3cTraceContext.prototype.renderFlags = function renderFlags() {
  let flagsInt = 0;
  if (this.sampled) {
    // eslint-disable-next-line no-bitwise
    flagsInt |= SAMPLED_BITMASK;
  }
  if (this.randomTraceId) {
    // eslint-disable-next-line no-bitwise
    flagsInt |= RANDOM_TRACE_ID_BITMASK;
  }
  return leftPad(flagsInt.toString(16), 2);
};

/**
 * @returns {boolean}
 */
W3cTraceContext.prototype.hasTraceState = function hasTraceState() {
  return ((this.instanaTraceId && this.instanaParentId) || this.traceStateHead || this.traceStateTail) != null;
};

/**
 * @returns {string}
 */
W3cTraceContext.prototype.renderTraceState = function renderTraceState() {
  if (!this.traceStateValid) {
    return '';
  }
  /** @type {Array.<*>} */
  let allKeyValuePairs = [];
  const instanaKeyValuePair = this.renderInstanaTraceStateValue();
  if (this.traceStateHead) {
    allKeyValuePairs = allKeyValuePairs.concat(this.traceStateHead);
  }
  if (instanaKeyValuePair) {
    allKeyValuePairs.push(instanaKeyValuePair);
  }
  if (this.traceStateTail) {
    allKeyValuePairs = allKeyValuePairs.concat(this.traceStateTail);
  }
  return allKeyValuePairs.join(',');
};

W3cTraceContext.prototype.renderInstanaTraceStateValue = function renderInstanaTraceStateValue() {
  if (this.instanaTraceId && this.instanaParentId) {
    let value = `${constants.w3cInstanaEquals + this.instanaTraceId};${this.instanaParentId}`;
    // pr and ty are rendered as a pair, and only if we know both (parsed or set). We never make up defaults here.
    if (this.instanaPrecision != null && this.instanaSamplingType != null) {
      value += `;pr:${this.instanaPrecision};ty:${this.instanaSamplingType}`;
    }
    return value;
  } else {
    return null;
  }
};

W3cTraceContext.prototype.resetTraceState = function resetTraceState() {
  this.traceStateValid = true;
  this.traceStateHead = null;
  this.instanaTraceId = null;
  this.instanaParentId = null;
  this.instanaPrecision = null;
  this.instanaSamplingType = null;
  this.traceStateTail = null;
};

/**
 * Returns the sampling threshold (th) of the ot key-value pair (e.g. `ot=th:8;rv:abc`) as received, as a hex string.
 * The ot key-value pair can be in front of or behind the in key-value pair.
 * Returns undefined if there is no `ot` key-value pair, no `th` in it, or if `th` is malformed.
 * @returns {string | undefined}
 */
W3cTraceContext.prototype.getOtelThreshold = function getOtelThreshold() {
  /** @type {Array.<string>} */
  const members = (this.traceStateHead || []).concat(this.traceStateTail || []);
  const otMember = members.find(kv => kv.indexOf(OTEL_TRACESTATE_PREFIX) === 0);
  if (!otMember) {
    return undefined;
  }
  const thField = otMember
    .substring(OTEL_TRACESTATE_PREFIX.length)
    .split(';')
    .find(field => field.indexOf('th:') === 0);
  const th = thField && thField.substring(3);
  return th && OTEL_THRESHOLD_REGEX.test(th) ? th : undefined;
};

/**
 * Sets the sampling precision (pr) and type (ty) that are rendered into the in key-value pair of tracestate. See the
 * constructor for what they mean. Call this when this tracer made the sampling decision, or when it continues a trace
 * that has been sampled upstream and has to pass the details on (the defaults are pr:4;ty:1).
 * @param {number} precision
 * @param {number} type
 */
W3cTraceContext.prototype.setInstanaSampling = function setInstanaSampling(precision, type) {
  this.instanaPrecision = precision;
  this.instanaSamplingType = type;
};

/**
 * Sets the sampling threshold (th) in the ot key-value pair. Only th is added or updated, all other fields of an
 * existing ot key-value pair (e.g. rv) and its position in tracestate are left untouched. If there is no ot key-value
 * pair yet, it is added to the right of the in key-value pair.
 * @param {string} thresholdHex
 */
W3cTraceContext.prototype.setOtelThreshold = function setOtelThreshold(thresholdHex) {
  const thField = `th:${thresholdHex}`;

  const updateOtMember = (/** @type {string} */ kv) => {
    if (kv.indexOf(OTEL_TRACESTATE_PREFIX) !== 0) {
      return kv;
    }
    const fields = kv
      .substring(OTEL_TRACESTATE_PREFIX.length)
      .split(';')
      .filter(field => field !== '');
    const thIndex = fields.findIndex(field => field.indexOf('th:') === 0);
    if (thIndex >= 0) {
      fields[thIndex] = thField;
    } else {
      fields.push(thField);
    }
    return `${OTEL_TRACESTATE_PREFIX}${fields.join(';')}`;
  };

  const hasOt = (/** @type {Array.<string> | null | undefined} */ members) =>
    !!members && members.some(kv => kv.indexOf(OTEL_TRACESTATE_PREFIX) === 0);

  if (hasOt(this.traceStateHead) || hasOt(this.traceStateTail)) {
    this.traceStateHead = this.traceStateHead && this.traceStateHead.map(updateOtMember);
    this.traceStateTail = this.traceStateTail && this.traceStateTail.map(updateOtMember);
  } else {
    this.traceStateTail = [`${OTEL_TRACESTATE_PREFIX}${thField}`].concat(this.traceStateTail || []);
  }
};

/**
 * Modifies this trace context object:
 * - updates the foreing parent ID in traceparent to the given given value (not that we do not set the
 *   foreign trace ID),
 * - sets the sampled flag in traceparent to true,
 * - upserts the in key-value pair in tracestate to the given trace ID and span ID, and moved to the leftmost position.
 * @param {string} instanaTraceId
 * @param {string} instanaParentId
 */
W3cTraceContext.prototype.updateParent = function updateParent(instanaTraceId, instanaParentId) {
  this.instanaTraceId = instanaTraceId;
  this.instanaParentId = instanaParentId;
  this.traceParentParentId = instanaParentId;
  if (this.traceStateHead && this.traceStateTail) {
    this.traceStateTail = this.traceStateHead.concat(this.traceStateTail);
  } else if (this.traceStateHead) {
    this.traceStateTail = this.traceStateHead;
  }
  // ^ If only this.traceStateTail has content, we do not need to update this.traceStateHead nor this.traceStateTail;
  // we only need to make sure all foreign key-value pairs come to the right of the in key-value pair, which they
  // do, if they are only in traceStateTail.

  // Remove everything from traceStateHead to move the in key-value pair to the leftmost position.
  this.traceStateHead = null;
  this.sampled = true;
};

/**
 * @param {string} longTraceId
 */
W3cTraceContext.prototype.restartTrace = function restartTrace(longTraceId) {
  this.traceParentValid = true;
  this.version = VERSION00;
  this.instanaTraceId = longTraceId ? tracingUtil.generateRandomLongTraceId() : tracingUtil.generateRandomTraceId();

  this.traceParentTraceId = longTraceId ? this.instanaTraceId : LEFT_PAD_16 + this.instanaTraceId;
  this.traceParentParentId = this.instanaParentId = tracingUtil.generateRandomSpanId();
  this.sampled = true;

  this.traceStateValid = true;
  this.traceStateHead = null;
  this.traceStateTail = null;
};

W3cTraceContext.prototype.disableSampling = function disableSampling() {
  if (this.sampled) {
    // See https://www.w3.org/TR/trace-context/#mutating-the-traceparent-field
    // "The parent-id field MUST be set to a new value with the sampled flag update."
    this.traceParentParentId = tracingUtil.generateRandomSpanId();
  }
  this.sampled = false;
};

W3cTraceContext.prototype.clone = function clone() {
  return Object.assign(new W3cTraceContext(), this);
};

W3cTraceContext.prototype.getMostRecentForeignTraceStateMember = function getMostRecentForeignTraceStateMember() {
  const traceStateToInspect = this.traceStateHead ? this.traceStateHead : this.traceStateTail;
  if (!traceStateToInspect || traceStateToInspect.length === 0) {
    return undefined;
  }
  return traceStateToInspect[0];
};

W3cTraceContext.VERSION00 = VERSION00;
W3cTraceContext.SAMPLED_BITMASK = SAMPLED_BITMASK;
W3cTraceContext.RANDOM_TRACE_ID_BITMASK = RANDOM_TRACE_ID_BITMASK;

module.exports = W3cTraceContext;
