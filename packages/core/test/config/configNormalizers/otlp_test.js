/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const { describe, it } = require('mocha');
const { expect } = require('chai');

const otlpNormalizer = require('../../../src/config/normalizers/otlp');

describe('config.normalizers.otlp', () => {
  describe('normalizeExternalConfig()', () => {
    it('should accept the complete OTLP config', () => {
      const { value, invalidKeys } = otlpNormalizer.normalizeExternalConfig({
        enabled: true,
        port: 4318,
        semConvVersion: '1.23',
        endpoint: 'http://otel-collector:4318',
        headers: { 'api-key': 'secret123', 'x-tenant-id': 'tenant1' },
        traces: { endpoint: 'http://instana-agent:4318/v1/traces' },
        logs: { endpoint: 'http://instana-agent:4318/v1/logs' }
      });

      expect(invalidKeys).to.deep.equal([]);
      expect(value).to.deep.equal({
        enabled: true,
        port: 4318,
        semConvVersion: '1.23',
        endpoint: 'http://otel-collector:4318',
        headers: { 'api-key': 'secret123', 'x-tenant-id': 'tenant1' },
        traces: { endpoint: 'http://instana-agent:4318/v1/traces' },
        logs: { endpoint: 'http://instana-agent:4318/v1/logs' }
      });
    });

    it('should use the same parsing as the env vars', () => {
      const { value } = otlpNormalizer.normalizeExternalConfig({
        enabled: 'true',
        port: '4318',
        headers: 'api-key=secret123, x-tenant-id=tenant1',
        endpoint: '  http://otel-collector:4318  '
      });

      expect(value).to.deep.equal({
        enabled: true,
        port: 4318,
        headers: { 'api-key': 'secret123', 'x-tenant-id': 'tenant1' },
        endpoint: 'http://otel-collector:4318'
      });
    });

    it('should only add attributes that are present', () => {
      expect(otlpNormalizer.normalizeExternalConfig({ enabled: false }).value).to.deep.equal({ enabled: false });
      expect(
        otlpNormalizer.normalizeExternalConfig({ traces: { endpoint: 'http://a:4318/v1/traces' } }).value
      ).to.deep.equal({ traces: { endpoint: 'http://a:4318/v1/traces' } });
    });

    it('should drop invalid values and report the attribute names, not the values', () => {
      const { value, invalidKeys } = otlpNormalizer.normalizeExternalConfig({
        enabled: 'maybe',
        port: 'abc',
        semConvVersion: 1.23,
        endpoint: 'otel-collector:4318',
        headers: 'invalid',
        traces: { endpoint: 'ftp://example.com' },
        logs: { endpoint: 42 }
      });

      expect(value).to.deep.equal({});
      expect(invalidKeys).to.deep.equal([
        'enabled',
        'port',
        'semConvVersion',
        'endpoint',
        'headers',
        'traces.endpoint',
        'logs.endpoint'
      ]);
      expect(JSON.stringify(invalidKeys)).to.not.include('ftp://');
    });

    it('should keep the valid values if others are invalid', () => {
      const { value, invalidKeys } = otlpNormalizer.normalizeExternalConfig({
        enabled: true,
        endpoint: 'not a url',
        logs: { endpoint: 'http://instana-agent:4318/v1/logs' }
      });

      expect(value).to.deep.equal({ enabled: true, logs: { endpoint: 'http://instana-agent:4318/v1/logs' } });
      expect(invalidKeys).to.deep.equal(['endpoint']);
    });

    it('should ignore null and undefined values without reporting them as invalid', () => {
      const { value, invalidKeys } = otlpNormalizer.normalizeExternalConfig({
        enabled: null,
        endpoint: undefined,
        traces: null,
        logs: {}
      });

      expect(value).to.deep.equal({});
      expect(invalidKeys).to.deep.equal([]);
    });

    it('should not fail for a missing or non-object config', () => {
      [undefined, null, 'string', 42, [], true].forEach(input => {
        expect(otlpNormalizer.normalizeExternalConfig(input)).to.deep.equal({ value: {}, invalidKeys: [] });
      });
    });

    it('should not modify the input', () => {
      const input = { enabled: 'true', headers: 'a=b', traces: { endpoint: 'http://a:4318/v1/traces' } };
      const copy = JSON.parse(JSON.stringify(input));

      otlpNormalizer.normalizeExternalConfig(input);

      expect(input).to.deep.equal(copy);
    });
  });
});
