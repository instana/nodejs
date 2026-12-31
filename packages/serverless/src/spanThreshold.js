/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const SERIALIZED_THRESHOLD_REGEX = /("sm":\{"s":\d+,"th":)"(\d+)"/g;

/**
 * Copied from @instana/core/src/util/spanThreshold.js to avoid a prod dependency on @instana/core.
 *
 * span.sm.th is a 56 bit integer that is kept as a decimal string (a JS number cannot hold every value exactly). The
 * backend expects a JSON number (long), so the quotes are removed from the serialized payload. Quotes inside of string
 * values are always escaped in JSON, so the pattern only matches the span.sm field itself.
 *
 * @param {string} serialized
 * @returns {string}
 */
exports.numberifySerialized = function numberifySerialized(serialized) {
  return serialized.replace(SERIALIZED_THRESHOLD_REGEX, '$1$2');
};
