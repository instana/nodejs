/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

// span.sm.th is a 56 bit integer. The tracer keeps it as a decimal string, because a JS number (64 bit float, 53 bit
// mantissa) can neither hold every value exactly nor print it with the exact digits. The backend expects a JSON number
// (long), so the quotes are removed from the serialized payload right before transmission.
const SERIALIZED_THRESHOLD_REGEX = /("sm":\{"s":\d+,"th":)"(\d+)"/g;

/**
 * Must be applied to every serialized payload that can contain spans. Quotes inside of string values are always
 * escaped in JSON, so the pattern only matches the span.sm field itself.
 *
 * @param {string} serialized
 * @returns {string}
 */
exports.numberifySerialized = function numberifySerialized(serialized) {
  return serialized.replace(SERIALIZED_THRESHOLD_REGEX, '$1$2');
};
