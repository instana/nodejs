/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const validators = require('../validator');

/**
 * @param {Record<string, any>} [otlpConfig]
 * @returns {import('../index').otlpExporterOptions}
 */
exports.normalizeExternalConfig = function normalizeExternalConfig(otlpConfig) {
  /** @type {import('../index').otlpExporterOptions} */
  const value = {};

  if (!otlpConfig || typeof otlpConfig !== 'object' || Array.isArray(otlpConfig)) {
    return value;
  }

  const enabled = validators.booleanValidator(otlpConfig.enabled);
  if (enabled !== undefined) value.enabled = enabled;

  const port = validators.numberValidator(otlpConfig.port);
  if (port !== undefined) value.port = port;

  const endpoint = validators.urlValidator(otlpConfig.endpoint);
  if (endpoint !== undefined) value.endpoint = endpoint;

  const headers = validators.otlpHeadersValidator(otlpConfig.headers);
  if (headers !== undefined) value.headers = headers;

  const tracesEndpoint = validators.urlValidator(otlpConfig.traces?.endpoint);
  if (tracesEndpoint !== undefined) value.traces = { endpoint: tracesEndpoint };

  const logsEndpoint = validators.urlValidator(otlpConfig.logs?.endpoint);
  if (logsEndpoint !== undefined) value.logs = { endpoint: logsEndpoint };

  return value;
};
