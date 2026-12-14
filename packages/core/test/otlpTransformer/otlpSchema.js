/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

/**
 * Minimal validator for the OTLP/JSON encoding rules
 * (https://opentelemetry.io/docs/specs/otlp/#json-protobuf-encoding).
 * It checks structural/format rules that hand-written deep.equal assertions can easily miss.
 * Every validate* function returns an array of human readable violations. An empty array means valid.
 */

const HEX_TRACE_ID = /^[0-9a-f]{32}$/;
const HEX_SPAN_ID = /^[0-9a-f]{16}$/;
const UINT64_STRING = /^\d+$/;
const ANY_VALUE_KEYS = [
  'stringValue',
  'boolValue',
  'intValue',
  'doubleValue',
  'arrayValue',
  'kvlistValue',
  'bytesValue'
];

function isUint64String(v) {
  return typeof v === 'string' && UINT64_STRING.test(v);
}

/**
 * Compares two non-negative decimal integer strings without BigInt (not allowed by the lint config).
 */
function compareUint64Strings(a, b) {
  const x = a.replace(/^0+(?=\d)/, '');
  const y = b.replace(/^0+(?=\d)/, '');
  if (x.length !== y.length) {
    return x.length - y.length;
  }
  if (x === y) {
    return 0;
  }
  return x < y ? -1 : 1;
}

function isObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function validateAnyValue(value, at, errors) {
  if (!isObject(value)) {
    errors.push(`${at}: AnyValue must be an object`);
    return;
  }
  const present = ANY_VALUE_KEYS.filter(k => value[k] !== undefined);
  if (present.length !== 1) {
    errors.push(`${at}: AnyValue must have exactly one value field, got [${present.join(', ')}]`);
    return;
  }
  const key = present[0];
  const v = value[key];
  if (key === 'stringValue' && typeof v !== 'string') errors.push(`${at}.stringValue must be a string`);
  if (key === 'boolValue' && typeof v !== 'boolean') errors.push(`${at}.boolValue must be a boolean`);
  if (key === 'doubleValue' && typeof v !== 'number') errors.push(`${at}.doubleValue must be a number`);
  if (key === 'intValue' && !(Number.isInteger(v) || (typeof v === 'string' && /^-?\d+$/.test(v)))) {
    errors.push(`${at}.intValue must be an integer or integer string, got ${JSON.stringify(v)}`);
  }
  if (key === 'arrayValue') {
    if (!Array.isArray(v.values)) errors.push(`${at}.arrayValue.values must be an array`);
    else v.values.forEach((e, i) => validateAnyValue(e, `${at}.arrayValue.values[${i}]`, errors));
  }
  if (key === 'kvlistValue') validateAttributes(v.values, `${at}.kvlistValue.values`, errors);
}

function validateAttributes(attributes, at, errors) {
  if (attributes === undefined) return;
  if (!Array.isArray(attributes)) {
    errors.push(`${at}: attributes must be an array`);
    return;
  }
  attributes.forEach((kv, i) => {
    const p = `${at}[${i}]`;
    if (!isObject(kv) || typeof kv.key !== 'string' || kv.key === '') {
      errors.push(`${p}: KeyValue needs a non-empty string key`);
      return;
    }
    validateAnyValue(kv.value, `${p}(${kv.key}).value`, errors);
  });
}

function validateNano(value, at, errors, { required = true } = {}) {
  if (value === undefined) {
    if (required) errors.push(`${at}: is required`);
    return;
  }
  if (typeof value !== 'string' || !UINT64_STRING.test(value)) {
    errors.push(`${at}: must be a decimal uint64 string, got ${JSON.stringify(value)}`);
  }
}

function validateResourceAndScope(entry, scopesKey, at, errors) {
  if (!isObject(entry.resource)) errors.push(`${at}.resource is required`);
  else validateAttributes(entry.resource.attributes, `${at}.resource.attributes`, errors);

  if (!Array.isArray(entry[scopesKey])) {
    errors.push(`${at}.${scopesKey} must be an array`);
    return [];
  }
  entry[scopesKey].forEach((s, i) => {
    if (!isObject(s.scope) || typeof s.scope.name !== 'string') {
      errors.push(`${at}.${scopesKey}[${i}].scope.name must be a string`);
    }
  });
  return entry[scopesKey];
}

function validateTracesPayload(payload) {
  const errors = [];
  if (!isObject(payload) || !Array.isArray(payload.resourceSpans)) {
    return ['payload.resourceSpans must be an array'];
  }
  payload.resourceSpans.forEach((rs, i) => {
    const scopes = validateResourceAndScope(rs, 'scopeSpans', `resourceSpans[${i}]`, errors);
    scopes.forEach((ss, j) => {
      (ss.spans || []).forEach((span, k) => {
        const at = `resourceSpans[${i}].scopeSpans[${j}].spans[${k}]`;
        if (!HEX_TRACE_ID.test(span.traceId || '')) errors.push(`${at}.traceId must be 32 lowercase hex chars`);
        if (!HEX_SPAN_ID.test(span.spanId || '')) errors.push(`${at}.spanId must be 16 lowercase hex chars`);
        if (span.parentSpanId !== undefined && !HEX_SPAN_ID.test(span.parentSpanId)) {
          errors.push(`${at}.parentSpanId must be 16 lowercase hex chars when set`);
        }
        if (typeof span.name !== 'string' || span.name === '') errors.push(`${at}.name must be a non-empty string`);
        if (!Number.isInteger(span.kind) || span.kind < 0 || span.kind > 5) errors.push(`${at}.kind must be 0..5`);
        validateNano(span.startTimeUnixNano, `${at}.startTimeUnixNano`, errors);
        validateNano(span.endTimeUnixNano, `${at}.endTimeUnixNano`, errors);
        if (
          isUint64String(span.startTimeUnixNano) &&
          isUint64String(span.endTimeUnixNano) &&
          compareUint64Strings(span.endTimeUnixNano, span.startTimeUnixNano) < 0
        ) {
          errors.push(`${at}: endTimeUnixNano must not be before startTimeUnixNano`);
        }
        if (span.status !== undefined && ![0, 1, 2].includes(span.status.code)) {
          errors.push(`${at}.status.code must be 0, 1 or 2`);
        }
        validateAttributes(span.attributes, `${at}.attributes`, errors);
      });
    });
  });
  return errors;
}

function validateLogsPayload(payload) {
  const errors = [];
  if (!isObject(payload) || !Array.isArray(payload.resourceLogs)) {
    return ['payload.resourceLogs must be an array'];
  }
  payload.resourceLogs.forEach((rl, i) => {
    const scopes = validateResourceAndScope(rl, 'scopeLogs', `resourceLogs[${i}]`, errors);
    scopes.forEach((sl, j) => {
      (sl.logRecords || []).forEach((rec, k) => {
        const at = `resourceLogs[${i}].scopeLogs[${j}].logRecords[${k}]`;
        validateNano(rec.timeUnixNano, `${at}.timeUnixNano`, errors);
        validateNano(rec.observedTimeUnixNano, `${at}.observedTimeUnixNano`, errors, { required: false });
        if (
          rec.severityNumber !== undefined &&
          !(Number.isInteger(rec.severityNumber) && rec.severityNumber >= 0 && rec.severityNumber <= 24)
        ) {
          errors.push(`${at}.severityNumber must be 0..24`);
        }
        if (rec.traceId !== undefined && !HEX_TRACE_ID.test(rec.traceId)) errors.push(`${at}.traceId must be 32 hex chars`);
        if (rec.spanId !== undefined && !HEX_SPAN_ID.test(rec.spanId)) errors.push(`${at}.spanId must be 16 hex chars`);
        if (rec.body !== undefined) validateAnyValue(rec.body, `${at}.body`, errors);
        validateAttributes(rec.attributes, `${at}.attributes`, errors);
      });
    });
  });
  return errors;
}

function validateNumberDataPoint(dp, at, errors) {
  const hasInt = dp.asInt !== undefined;
  const hasDouble = dp.asDouble !== undefined;
  if (hasInt === hasDouble) errors.push(`${at}: exactly one of asInt/asDouble is required`);
  if (hasInt && !(Number.isInteger(dp.asInt) || /^-?\d+$/.test(dp.asInt))) errors.push(`${at}.asInt must be an integer`);
  if (hasDouble && typeof dp.asDouble !== 'number') errors.push(`${at}.asDouble must be a number`);
}

function validateMetricsPayload(payload) {
  const errors = [];
  if (!isObject(payload) || !Array.isArray(payload.resourceMetrics)) {
    return ['payload.resourceMetrics must be an array'];
  }
  payload.resourceMetrics.forEach((rm, i) => {
    const scopes = validateResourceAndScope(rm, 'scopeMetrics', `resourceMetrics[${i}]`, errors);
    scopes.forEach((sm, j) => {
      (sm.metrics || []).forEach((metric, k) => {
        const at = `resourceMetrics[${i}].scopeMetrics[${j}].metrics[${k}](${metric.name})`;
        if (typeof metric.name !== 'string' || metric.name === '') errors.push(`${at}.name must be a non-empty string`);
        const kinds = ['gauge', 'sum', 'histogram', 'exponentialHistogram', 'summary'].filter(
          key => metric[key] !== undefined
        );
        if (kinds.length !== 1) {
          errors.push(`${at}: exactly one metric data field is required, got [${kinds.join(', ')}]`);
          return;
        }
        const kind = kinds[0];
        const data = metric[kind];
        if (!Array.isArray(data.dataPoints)) {
          errors.push(`${at}.${kind}.dataPoints must be an array`);
          return;
        }
        if (kind === 'sum' || kind === 'histogram') {
          if (![1, 2].includes(data.aggregationTemporality)) {
            errors.push(`${at}.${kind}.aggregationTemporality must be 1 (delta) or 2 (cumulative)`);
          }
        }
        if (kind === 'sum' && typeof data.isMonotonic !== 'boolean') errors.push(`${at}.sum.isMonotonic must be a boolean`);
        data.dataPoints.forEach((dp, d) => {
          const p = `${at}.${kind}.dataPoints[${d}]`;
          validateNano(dp.timeUnixNano, `${p}.timeUnixNano`, errors);
          validateAttributes(dp.attributes, `${p}.attributes`, errors);
          if (kind === 'gauge' || kind === 'sum') validateNumberDataPoint(dp, p, errors);
          if (kind === 'histogram') {
            if (!Number.isInteger(dp.count)) errors.push(`${p}.count must be an integer`);
            if (dp.bucketCounts && dp.explicitBounds && dp.bucketCounts.length !== dp.explicitBounds.length + 1) {
              errors.push(`${p}: bucketCounts.length must be explicitBounds.length + 1`);
            }
          }
        });
      });
    });
  });
  return errors;
}

module.exports = {
  validateTracesPayload,
  validateLogsPayload,
  validateMetricsPayload
};
