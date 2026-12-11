/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const validators = require('../validator');

/**
 * Validates the OTLP config of an external source (e.g. the agent). Invalid values are dropped and reported by name
 * in `invalidKeys`.
 *
 * @param {Record<string, any>} [otlpConfig]
 * @returns {{ value: import('../index').otlpExporterOptions, invalidKeys: string[] }}
 */
exports.normalizeExternalConfig = function normalizeExternalConfig(otlpConfig) {
  /** @type {import('../index').otlpExporterOptions} */
  const value = {};
  /** @type {string[]} */
  const invalidKeys = [];

  if (!otlpConfig || typeof otlpConfig !== 'object' || Array.isArray(otlpConfig)) {
    return { value, invalidKeys };
  }

  /**
   * @param {string} configPath
   * @param {*} rawValue
   * @param {(value: any) => any} validator
   * @returns {*} the validated value or undefined
   */
  const validate = (configPath, rawValue, validator) => {
    if (rawValue == null) return undefined;

    const validated = validator(rawValue);
    if (validated === undefined) {
      invalidKeys.push(configPath);
    }
    return validated;
  };

  const enabled = validate('enabled', otlpConfig.enabled, validators.booleanValidator);
  if (enabled !== undefined) value.enabled = enabled;

  const port = validate('port', otlpConfig.port, validators.numberValidator);
  if (port !== undefined) value.port = port;

  const semConvVersion = validate('semConvVersion', otlpConfig.semConvVersion, validators.stringValidator);
  if (semConvVersion !== undefined) value.semConvVersion = semConvVersion;

  const endpoint = validate('endpoint', otlpConfig.endpoint, validators.urlValidator);
  if (endpoint !== undefined) value.endpoint = endpoint;

  const headers = validate('headers', otlpConfig.headers, validators.otlpHeadersValidator);
  if (headers !== undefined) value.headers = headers;

  const tracesEndpoint = validate('traces.endpoint', otlpConfig.traces?.endpoint, validators.urlValidator);
  if (tracesEndpoint !== undefined) value.traces = { endpoint: tracesEndpoint };

  const logsEndpoint = validate('logs.endpoint', otlpConfig.logs?.endpoint, validators.urlValidator);
  if (logsEndpoint !== undefined) value.logs = { endpoint: logsEndpoint };

  return { value, invalidKeys };
};
