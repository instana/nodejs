/*
 * (c) Copyright IBM Corp. 2021
 * (c) Copyright Instana Inc. and contributors 2019
 */

/* eslint-disable no-loss-of-precision */

'use strict';

const expect = require('chai').expect;
const fs = require('fs');
const path = require('path');
const { createFakeLogger } = require('../test_util');
const coreConfig = require('../../src/config');

describe('config.normalizeConfig', () => {
  /** @type {ReturnType<typeof createFakeLogger> & { warnMessages: string[] }} */
  let fakeLogger;

  before(() => {
    fakeLogger = createFakeLogger();
    fakeLogger.warnMessages = [];
    fakeLogger.warn = msg => fakeLogger.warnMessages.push(msg);
    coreConfig.init(fakeLogger);
  });

  beforeEach(() => {
    resetEnv();
    fakeLogger.warnMessages = [];
  });
  afterEach(resetEnv);

  function resetEnv() {
    delete process.env.INSTANA_TRACING_DISABLE;
    delete process.env.INSTANA_TRACING_DISABLE_INSTRUMENTATIONS;
    delete process.env.INSTANA_TRACING_DISABLE_GROUPS;
    delete process.env.INSTANA_TRACING_DISABLE_EOL_EVENTS;
    delete process.env.INSTANA_DISABLE_AUTO_INSTR;
    delete process.env.INSTANA_TRACE_IMMEDIATELY;
    delete process.env.INSTANA_EXTRA_HTTP_HEADERS;
    delete process.env.INSTANA_FORCE_TRANSMISSION_STARTING_AT;
    delete process.env.INSTANA_METRICS_POLL_RATE;
    delete process.env.INSTANA_METRICS_TRANSMISSION_DELAY;
    delete process.env.INSTANA_SECRETS;
    delete process.env.INSTANA_SERVICE_NAME;
    delete process.env.INSTANA_STACK_TRACE;
    delete process.env.INSTANA_STACK_TRACE_LENGTH;
    delete process.env.INSTANA_TRACING_TRANSMISSION_DELAY;
    delete process.env.INSTANA_TRACING_INITIAL_TRANSMISSION_DELAY;
    delete process.env.INSTANA_SPANBATCHING_ENABLED;
    delete process.env.INSTANA_DISABLE_SPANBATCHING;
    delete process.env.INSTANA_TRACING_DISABLE_W3C_CORRELATION;
    delete process.env.INSTANA_DISABLE_W3C_TRACE_CORRELATION;
    delete process.env.INSTANA_TRACING_DISABLE_W3C_PROPAGATION;
    delete process.env.INSTANA_TRACING_CAPTURE_W3C_BAGGAGE;
    delete process.env.INSTANA_TRACING_DISABLE_W3C;
    delete process.env.INSTANA_DISABLE_USE_OPENTELEMETRY;
    delete process.env.INSTANA_KAFKA_TRACE_CORRELATION;
    delete process.env.INSTANA_PACKAGE_JSON_PATH;
    delete process.env.INSTANA_ALLOW_ROOT_EXIT_SPAN;
    delete process.env.INSTANA_IGNORE_ENDPOINTS;
    delete process.env.INSTANA_IGNORE_ENDPOINTS_PATH;
    delete process.env.INSTANA_IGNORE_ENDPOINTS_DISABLE_SUPPRESSION;
    delete process.env.INSTANA_TRACING_OTLP_ENABLED;
    delete process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
    delete process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT;
    delete process.env.OTEL_EXPORTER_OTLP_LOGS_ENDPOINT;
    delete process.env.OTEL_EXPORTER_OTLP_HEADERS;
    delete process.env.INSTANA_TRACING_HTTP_EXIT_CLASSIFY_ALL_4XX_AS_ERRORS;
    delete process.env.INSTANA_TRACING_HTTP_EXIT_CLASSIFY_AS_ERRORS;
    delete process.env.INSTANA_TRACING_CAPTURE_LOG_LEVEL;
    delete process.env.INSTANA_TRACING_DB_BIND_VARIABLES_DISABLE;
    delete process.env.INSTANA_TRACING_DB_BIND_VARIABLES_ALLOWED_COLUMNS;
    delete process.env.INSTANA_TRACING_DISABLE_SERVER_TIMING;
  }

  describe('default configuration', () => {
    it('should apply all defaults', () => {
      checkDefaults(coreConfig.normalize());
      checkDefaults(coreConfig.normalize({ userConfig: { userConfig: {} } }));
      checkDefaults(coreConfig.normalize({ userConfig: { userConfig: { tracing: {}, metrics: {} } } }));
      checkDefaults(coreConfig.normalize({ userConfig: { userConfig: { unknowConfigOption: 13 } } }));
    });
  });

  describe('service name configuration', () => {
    it('should accept service name', () => {
      const config = coreConfig.normalize({ userConfig: { serviceName: 'custom-service-name' } });
      expect(config.serviceName).to.equal('custom-service-name');
    });

    it('should accept service name from env var', () => {
      process.env.INSTANA_SERVICE_NAME = 'very-custom-service-name';
      const config = coreConfig.normalize();
      expect(config.serviceName).to.equal('very-custom-service-name');
    });

    it('should not accept non-string service name', () => {
      const config = coreConfig.normalize({ userConfig: { serviceName: 42 } });
      expect(config.serviceName).to.not.exist;
    });

    it('should use config when env not set', () => {
      const config = coreConfig.normalize({ userConfig: { serviceName: 'config-service-name' } });
      expect(config.serviceName).to.equal('config-service-name');
    });

    it('should give precedence to INSTANA_SERVICE_NAME env var over config', () => {
      process.env.INSTANA_SERVICE_NAME = 'env-service';
      const config = coreConfig.normalize({ userConfig: { serviceName: 'config-service' } });
      expect(config.serviceName).to.equal('env-service');
    });
  });

  describe('metrics configuration', () => {
    it('should snap to nearest allowed value when config transmissionDelay is not in allowed list', () => {
      const config = coreConfig.normalize({
        userConfig: {
          metrics: {
            transmissionDelay: 4753
          }
        }
      });
      // nearest allowed value to 4753 ms is 5000 ms
      expect(config.metrics.transmissionDelay).to.equal(5000);
    });

    it('should snap to nearest allowed value when INSTANA_METRICS_TRANSMISSION_DELAY is not in allowed list', () => {
      process.env.INSTANA_METRICS_TRANSMISSION_DELAY = '2500';
      const config = coreConfig.normalize();
      // nearest allowed value to 2500 ms is 1000 ms
      expect(config.metrics.transmissionDelay).to.equal(1000);
    });

    it('should use default transmissionDelay when INSTANA_METRICS_TRANSMISSION_DELAY is non-numerical', () => {
      process.env.INSTANA_METRICS_TRANSMISSION_DELAY = 'x2500';
      const config = coreConfig.normalize();
      expect(config.metrics.transmissionDelay).to.equal(1000);
    });

    it('should snap to nearest allowed value when INSTANA_METRICS_TRANSMISSION_DELAY is 6000', () => {
      process.env.INSTANA_METRICS_TRANSMISSION_DELAY = '6000';
      const normalizedConfig = coreConfig.normalize();
      // nearest allowed value to 6000 ms is 5000 ms
      expect(normalizedConfig.metrics.transmissionDelay).to.equal(5000);
    });

    it('should accept transmissionDelay of 5000 as it is in the allowed list', () => {
      process.env.INSTANA_METRICS_TRANSMISSION_DELAY = '5000';
      const normalizedConfig = coreConfig.normalize();
      // nearest allowed value to 6000 ms is 5000 ms
      expect(normalizedConfig.metrics.transmissionDelay).to.equal(5000);
    });

    it('should snap config transmissionDelay of 90000 to nearest allowed value of 60000', () => {
      const config = coreConfig.normalize({
        userConfig: {
          metrics: {
            transmissionDelay: 90 * 1000
          }
        }
      });
      // nearest allowed value to 90000 ms is 60000 ms (tie broken by first match)
      expect(config.metrics.transmissionDelay).to.equal(60000);
    });

    it('should use default (1000) for transmissionDelay when neither env nor config is set', () => {
      const config = coreConfig.normalize({});
      expect(config.metrics.transmissionDelay).to.equal(1000);
    });

    it('should give precedence to INSTANA_METRICS_TRANSMISSION_DELAY env var over config', () => {
      process.env.INSTANA_METRICS_TRANSMISSION_DELAY = '30000';
      const config = coreConfig.normalize({ userConfig: { metrics: { transmissionDelay: 5000 } } });
      expect(config.metrics.transmissionDelay).to.equal(30000);
    });

    it('should fall back to config when env var is invalid for transmissionDelay', () => {
      process.env.INSTANA_METRICS_TRANSMISSION_DELAY = 'invalid';
      const config = coreConfig.normalize({ userConfig: { metrics: { transmissionDelay: 5000 } } });
      expect(config.metrics.transmissionDelay).to.equal(5000);
    });

    it('should fall back to default when both env and config are invalid for transmissionDelay', () => {
      process.env.INSTANA_METRICS_TRANSMISSION_DELAY = 'invalid';
      const config = coreConfig.normalize({ userConfig: { metrics: { transmissionDelay: 'also-invalid' } } });
      expect(config.metrics.transmissionDelay).to.equal(1000);
    });

    it('should accept transmissionDelay of 60000 as it is in the allowed list', () => {
      process.env.INSTANA_METRICS_TRANSMISSION_DELAY = '60000';
      const config = coreConfig.normalize();
      expect(config.metrics.transmissionDelay).to.equal(60000);
    });

    it('should accept config transmissionDelay of 60000 as it is in the allowed list', () => {
      const config = coreConfig.normalize({ userConfig: { metrics: { transmissionDelay: 60000 } } });
      expect(config.metrics.transmissionDelay).to.equal(60000);
    });

    it('should snap 72000 to nearest allowed value of 60000 via env var', () => {
      process.env.INSTANA_METRICS_TRANSMISSION_DELAY = '72000';
      const config = coreConfig.normalize();
      // nearest allowed value to 72000 ms is 60000 ms
      expect(config.metrics.transmissionDelay).to.equal(60000);
    });

    it('should snap 72000 to nearest allowed value of 60000 via config', () => {
      const config = coreConfig.normalize({ userConfig: { metrics: { transmissionDelay: 72000 } } });
      // nearest allowed value to 72000 ms is 60000 ms
      expect(config.metrics.transmissionDelay).to.equal(60000);
    });

    it('should accept transmissionDelay of 60000 as it is in the allowed list', () => {
      process.env.INSTANA_METRICS_TRANSMISSION_DELAY = '60000';
      const config = coreConfig.normalize();
      expect(config.metrics.transmissionDelay).to.equal(60000);
    });

    it('should accept config transmissionDelay of 60000 as it is in the allowed list', () => {
      const config = coreConfig.normalize({ userConfig: { metrics: { transmissionDelay: 60000 } } });
      expect(config.metrics.transmissionDelay).to.equal(60000);
    });

    it('should snap 72000 to nearest allowed value of 60000 via env var', () => {
      process.env.INSTANA_METRICS_TRANSMISSION_DELAY = '72000';
      const config = coreConfig.normalize();
      // nearest allowed value to 72000 ms is 60000 ms
      expect(config.metrics.transmissionDelay).to.equal(60000);
    });

    it('should snap 72000 to nearest allowed value of 60000 via config', () => {
      const config = coreConfig.normalize({ userConfig: { metrics: { transmissionDelay: 72000 } } });
      // nearest allowed value to 72000 ms is 60000 ms
      expect(config.metrics.transmissionDelay).to.equal(60000);
    });

    it('should snap 112000 to max allowed value of 60000 via config', () => {
      const config = coreConfig.normalize({ userConfig: { metrics: { transmissionDelay: 112000 } } });
      // nearest allowed value to 112000 ms is 60000 ms
      expect(config.metrics.transmissionDelay).to.equal(60000);
    });

    it('should use custom config.metrics.timeBetweenHealthcheckCalls', () => {
      const config = coreConfig.normalize({
        userConfig: {
          metrics: {
            timeBetweenHealthcheckCalls: 9876
          }
        }
      });
      expect(config.metrics.timeBetweenHealthcheckCalls).to.equal(9876);
    });
  });

  describe('INSTANA_METRICS_POLL_RATE', () => {
    it('should accept INSTANA_METRICS_POLL_RATE in seconds and convert to ms', () => {
      process.env.INSTANA_METRICS_POLL_RATE = '5';
      const config = coreConfig.normalize();
      expect(config.metrics.transmissionDelay).to.equal(5000);
    });

    it('should accept INSTANA_METRICS_POLL_RATE of 1 (1s = 1000ms)', () => {
      process.env.INSTANA_METRICS_POLL_RATE = '1';
      const config = coreConfig.normalize();
      expect(config.metrics.transmissionDelay).to.equal(1000);
    });

    it('should accept INSTANA_METRICS_POLL_RATE of 60 (60s = 60000ms)', () => {
      process.env.INSTANA_METRICS_POLL_RATE = '60';
      const config = coreConfig.normalize();
      expect(config.metrics.transmissionDelay).to.equal(60000);
    });

    it('should snap INSTANA_METRICS_POLL_RATE to nearest allowed value (e.g. 7s → 5000ms)', () => {
      process.env.INSTANA_METRICS_POLL_RATE = '7';
      const config = coreConfig.normalize();
      // 7s = 7000ms; nearest allowed is 5000ms
      expect(config.metrics.transmissionDelay).to.equal(5000);
    });

    it('should fall back to default when INSTANA_METRICS_POLL_RATE is non-numerical', () => {
      process.env.INSTANA_METRICS_POLL_RATE = 'abc';
      const config = coreConfig.normalize();
      expect(config.metrics.transmissionDelay).to.equal(1000);
    });

    it('should fall back to in-code config when INSTANA_METRICS_POLL_RATE is non-numerical', () => {
      process.env.INSTANA_METRICS_POLL_RATE = 'abc';
      const config = coreConfig.normalize({ userConfig: { metrics: { transmissionDelay: 5000 } } });
      expect(config.metrics.transmissionDelay).to.equal(5000);
    });

    it('should give INSTANA_METRICS_POLL_RATE priority over INSTANA_METRICS_TRANSMISSION_DELAY', () => {
      process.env.INSTANA_METRICS_POLL_RATE = '10';
      process.env.INSTANA_METRICS_TRANSMISSION_DELAY = '30000';
      const config = coreConfig.normalize();
      // INSTANA_METRICS_POLL_RATE = 10s = 10000ms wins
      expect(config.metrics.transmissionDelay).to.equal(10000);
    });

    it('should give INSTANA_METRICS_POLL_RATE priority over metrics.pollRate in-code', () => {
      process.env.INSTANA_METRICS_POLL_RATE = '30';
      const config = coreConfig.normalize({ userConfig: { metrics: { pollRate: 5 } } });
      // env wins: 30s = 30000ms
      expect(config.metrics.transmissionDelay).to.equal(30000);
    });

    it('should give INSTANA_METRICS_POLL_RATE priority over metrics.transmissionDelay in-code', () => {
      process.env.INSTANA_METRICS_POLL_RATE = '20';
      const config = coreConfig.normalize({ userConfig: { metrics: { transmissionDelay: 5000 } } });
      // env wins: 20s = 20000ms
      expect(config.metrics.transmissionDelay).to.equal(20000);
    });

    it('should not emit a deprecation warning when INSTANA_METRICS_POLL_RATE is used', () => {
      process.env.INSTANA_METRICS_POLL_RATE = '5';
      coreConfig.normalize();
      const hasDeprecation = fakeLogger.warnMessages.some(m =>
        m.includes('INSTANA_METRICS_TRANSMISSION_DELAY is deprecated')
      );
      expect(hasDeprecation).to.be.false;
    });

    it('should not emit a deprecation warning when INSTANA_METRICS_POLL_RATE is set even if INSTANA_METRICS_TRANSMISSION_DELAY is also set', () => {
      process.env.INSTANA_METRICS_POLL_RATE = '5';
      process.env.INSTANA_METRICS_TRANSMISSION_DELAY = '30000';
      coreConfig.normalize();
      const hasDeprecation = fakeLogger.warnMessages.some(m =>
        m.includes('INSTANA_METRICS_TRANSMISSION_DELAY is deprecated')
      );
      expect(hasDeprecation).to.be.false;
    });
  });

  describe('metrics.pollRate in-code config', () => {
    it('should accept metrics.pollRate in seconds and convert to ms', () => {
      const config = coreConfig.normalize({ userConfig: { metrics: { pollRate: 5 } } });
      expect(config.metrics.transmissionDelay).to.equal(5000);
    });

    it('should accept metrics.pollRate of 1 (1s = 1000ms)', () => {
      const config = coreConfig.normalize({ userConfig: { metrics: { pollRate: 1 } } });
      expect(config.metrics.transmissionDelay).to.equal(1000);
    });

    it('should accept metrics.pollRate of 60 (60s = 60000ms)', () => {
      const config = coreConfig.normalize({ userConfig: { metrics: { pollRate: 60 } } });
      expect(config.metrics.transmissionDelay).to.equal(60000);
    });

    it('should snap metrics.pollRate to nearest allowed value (e.g. 7s → 5000ms)', () => {
      const config = coreConfig.normalize({ userConfig: { metrics: { pollRate: 7 } } });
      // 7s = 7000ms; nearest allowed is 5000ms
      expect(config.metrics.transmissionDelay).to.equal(5000);
    });

    it('should fall back to metrics.transmissionDelay when metrics.pollRate is invalid', () => {
      const config = coreConfig.normalize({ userConfig: { metrics: { pollRate: 'bad', transmissionDelay: 10000 } } });
      expect(config.metrics.transmissionDelay).to.equal(10000);
    });

    it('should give metrics.pollRate priority over metrics.transmissionDelay', () => {
      const config = coreConfig.normalize({ userConfig: { metrics: { pollRate: 30, transmissionDelay: 5000 } } });
      // pollRate wins: 30s = 30000ms
      expect(config.metrics.transmissionDelay).to.equal(30000);
    });

    it('should fall back to default when metrics.pollRate is invalid and transmissionDelay is not set', () => {
      const config = coreConfig.normalize({ userConfig: { metrics: { pollRate: 'bad' } } });
      expect(config.metrics.transmissionDelay).to.equal(1000);
    });
  });

  describe('INSTANA_METRICS_TRANSMISSION_DELAY deprecation', () => {
    it('should emit a deprecation warning when INSTANA_METRICS_TRANSMISSION_DELAY is used', () => {
      process.env.INSTANA_METRICS_TRANSMISSION_DELAY = '5000';
      coreConfig.normalize();
      const hasDeprecation = fakeLogger.warnMessages.some(m =>
        m.includes('INSTANA_METRICS_TRANSMISSION_DELAY is deprecated')
      );
      expect(hasDeprecation).to.be.true;
    });

    it('should emit a deprecation warning even when INSTANA_METRICS_TRANSMISSION_DELAY value is invalid', () => {
      process.env.INSTANA_METRICS_TRANSMISSION_DELAY = 'invalid';
      coreConfig.normalize();
      const hasDeprecation = fakeLogger.warnMessages.some(m =>
        m.includes('INSTANA_METRICS_TRANSMISSION_DELAY is deprecated')
      );
      expect(hasDeprecation).to.be.true;
    });

    it('should not emit a deprecation warning when INSTANA_METRICS_TRANSMISSION_DELAY is not set', () => {
      coreConfig.normalize();
      const hasDeprecation = fakeLogger.warnMessages.some(m =>
        m.includes('INSTANA_METRICS_TRANSMISSION_DELAY is deprecated')
      );
      expect(hasDeprecation).to.be.false;
    });
  });

  describe('tracing configuration', () => {
    describe('enabling and disabling tracing', () => {
      it('should disable tracing with enabled: false', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { enabled: false } } });
        expect(config.tracing.enabled).to.be.false;
        expect(config.tracing.automaticTracingEnabled).to.be.false;
      });

      it('should disable tracing with disable: true', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { enabled: false } } });
        expect(config.tracing.enabled).to.be.false;
        expect(config.tracing.automaticTracingEnabled).to.be.false;
      });

      it('should disable automatic tracing', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { automaticTracingEnabled: false } } });
        expect(config.tracing.enabled).to.be.true;
        expect(config.tracing.automaticTracingEnabled).to.be.false;
      });

      it('should disable automatic tracing via INSTANA_DISABLE_AUTO_INSTR', () => {
        process.env.INSTANA_DISABLE_AUTO_INSTR = 'true';
        const config = coreConfig.normalize();
        expect(config.tracing.enabled).to.be.true;
        expect(config.tracing.automaticTracingEnabled).to.be.false;
      });

      it('should not enable automatic tracing when tracing is disabled in general', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              enabled: false,
              automaticTracingEnabled: true
            }
          }
        });
        expect(config.tracing.enabled).to.be.false;
        expect(config.tracing.automaticTracingEnabled).to.be.false;
      });

      it('should use default (true) for tracing.enabled when neither env nor config is set', () => {
        const config = coreConfig.normalize({});
        expect(config.tracing.enabled).to.be.true;
      });

      it('should give precedence to INSTANA_TRACING_DISABLE env var set to true over config set to true', () => {
        process.env.INSTANA_TRACING_DISABLE = 'true';
        const config = coreConfig.normalize({ userConfig: { tracing: { enabled: true } } });
        expect(config.tracing.enabled).to.be.false;
      });

      it('should give precedence to INSTANA_TRACING_DISABLE env var set to false over config set to false', () => {
        process.env.INSTANA_TRACING_DISABLE = 'false';
        const config = coreConfig.normalize({ userConfig: { tracing: { enabled: false } } });
        expect(config.tracing.enabled).to.be.true;
      });

      it('should give precedence to INSTANA_TRACING_DISABLE env var over default', () => {
        process.env.INSTANA_TRACING_DISABLE = 'true';
        const config = coreConfig.normalize({});
        expect(config.tracing.enabled).to.be.false;
      });

      it('should enable tracing if env var conatin non-boolean value', () => {
        process.env.INSTANA_TRACING_DISABLE = 'redis';
        const config = coreConfig.normalize({});
        expect(config.tracing.enabled).to.be.true;
      });

      it('should use default (true) for automaticTracingEnabled when neither env nor config is set', () => {
        const config = coreConfig.normalize({});
        expect(config.tracing.automaticTracingEnabled).to.be.true;
      });

      it('should give precedence to INSTANA_DISABLE_AUTO_INSTR env var set to true over config set to true', () => {
        process.env.INSTANA_DISABLE_AUTO_INSTR = 'true';
        const config = coreConfig.normalize({ userConfig: { tracing: { automaticTracingEnabled: true } } });
        expect(config.tracing.automaticTracingEnabled).to.be.false;
      });

      it('should give precedence to INSTANA_DISABLE_AUTO_INSTR env var set to false over config set to false', () => {
        process.env.INSTANA_DISABLE_AUTO_INSTR = 'false';
        const config = coreConfig.normalize({ userConfig: { tracing: { automaticTracingEnabled: false } } });
        expect(config.tracing.automaticTracingEnabled).to.be.true;
      });

      it('should give precedence to INSTANA_DISABLE_AUTO_INSTR env var over default', () => {
        process.env.INSTANA_DISABLE_AUTO_INSTR = 'true';
        const config = coreConfig.normalize({});
        expect(config.tracing.automaticTracingEnabled).to.be.false;
      });
    });

    describe('immediate activation', () => {
      it('should enable immediate tracing activation', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { activateImmediately: true } } });
        expect(config.tracing.activateImmediately).to.be.true;
      });

      it('should enable immediate tracing activation via INSTANA_TRACE_IMMEDIATELY', () => {
        process.env.INSTANA_TRACE_IMMEDIATELY = 'true';
        const config = coreConfig.normalize();
        expect(config.tracing.activateImmediately).to.be.true;
      });

      it('should not enable immediate tracing activation when tracing is disabled in general', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              enabled: false,
              activateImmediately: true
            }
          }
        });
        expect(config.tracing.enabled).to.be.false;
        expect(config.tracing.activateImmediately).to.be.false;
      });

      it('should use default (false) for activateImmediately when neither env nor config is set', () => {
        const config = coreConfig.normalize({});
        expect(config.tracing.activateImmediately).to.be.false;
      });

      it('should give precedence to INSTANA_TRACE_IMMEDIATELY env var set to true over config set to false', () => {
        process.env.INSTANA_TRACE_IMMEDIATELY = 'true';
        const config = coreConfig.normalize({ userConfig: { tracing: { activateImmediately: false } } });
        expect(config.tracing.activateImmediately).to.be.true;
      });

      it('should give precedence to INSTANA_TRACE_IMMEDIATELY env var set to false over config set to true', () => {
        process.env.INSTANA_TRACE_IMMEDIATELY = 'false';
        const config = coreConfig.normalize({ userConfig: { tracing: { activateImmediately: true } } });
        expect(config.tracing.activateImmediately).to.be.false;
      });
    });

    describe('transmission settings', () => {
      it('should use custom tracing transmission settings from config', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              maxBufferedSpans: 13,
              forceTransmissionStartingAt: 2,
              transmissionDelay: 9753
            }
          }
        });
        expect(config.tracing.maxBufferedSpans).to.equal(13);
        expect(config.tracing.forceTransmissionStartingAt).to.equal(2);
        expect(config.tracing.transmissionDelay).to.equal(9753);
      });

      it('should use custom tracing transmission settings from env vars', () => {
        process.env.INSTANA_FORCE_TRANSMISSION_STARTING_AT = '2468';
        process.env.INSTANA_TRACING_TRANSMISSION_DELAY = '2500';
        const config = coreConfig.normalize();
        expect(config.tracing.forceTransmissionStartingAt).to.equal(2468);
        expect(config.tracing.transmissionDelay).to.equal(2500);
      });

      it('should use default tracing transmission settings when env vars are non-numerical', () => {
        process.env.INSTANA_FORCE_TRANSMISSION_STARTING_AT = 'a2468';
        process.env.INSTANA_TRACING_TRANSMISSION_DELAY = 'x2500';
        const config = coreConfig.normalize();
        expect(config.tracing.forceTransmissionStartingAt).to.equal(500);
        expect(config.tracing.transmissionDelay).to.equal(1000);
      });

      it('should give precedence to INSTANA_TRACING_TRANSMISSION_DELAY env var over config', () => {
        process.env.INSTANA_TRACING_TRANSMISSION_DELAY = '4000';
        const config = coreConfig.normalize({ userConfig: { tracing: { transmissionDelay: 2000 } } });
        expect(config.tracing.transmissionDelay).to.equal(4000);
      });

      it('should give precedence to INSTANA_FORCE_TRANSMISSION_STARTING_AT env var over config', () => {
        process.env.INSTANA_FORCE_TRANSMISSION_STARTING_AT = '700';
        const config = coreConfig.normalize({ userConfig: { tracing: { forceTransmissionStartingAt: 300 } } });
        expect(config.tracing.forceTransmissionStartingAt).to.equal(700);
      });

      it('should fall back to config when env var is invalid for transmissionDelay', () => {
        process.env.INSTANA_TRACING_TRANSMISSION_DELAY = 'invalid';
        const config = coreConfig.normalize({ userConfig: { tracing: { transmissionDelay: 5000 } } });
        expect(config.tracing.transmissionDelay).to.equal(5000);
      });

      it('should fall back to default when both env and config are invalid for transmissionDelay', () => {
        process.env.INSTANA_TRACING_TRANSMISSION_DELAY = 'invalid';
        const config = coreConfig.normalize({ userConfig: { tracing: { transmissionDelay: 'also-invalid' } } });
        expect(config.tracing.transmissionDelay).to.equal(1000);
      });
    });

    describe('HTTP headers configuration', () => {
      it('should use extra http headers (and normalize to lower case)', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              http: {
                extraHttpHeadersToCapture: ['yo', 'LO']
              }
            }
          }
        });
        expect(config.tracing.http.extraHttpHeadersToCapture).to.deep.equal(['yo', 'lo']);
      });

      it('should reject non-array extra http headers configuration value', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              http: {
                extraHttpHeadersToCapture: 'yolo'
              }
            }
          }
        });
        expect(config.tracing.http.extraHttpHeadersToCapture).to.be.an('array');
        expect(config.tracing.http.extraHttpHeadersToCapture).to.be.empty;
      });

      it('should parse extra headers from env var', () => {
        process.env.INSTANA_EXTRA_HTTP_HEADERS = ' X-Header-1 ; X-hEADer-2 , X-Whatever ';
        const config = coreConfig.normalize();
        expect(config.tracing.http.extraHttpHeadersToCapture).to.deep.equal(['x-header-1', 'x-header-2', 'x-whatever']);
      });

      it('must use default extra headers (empty list) when INSTANA_EXTRA_HTTP_HEADERS is invalid', () => {
        process.env.INSTANA_EXTRA_HTTP_HEADERS = ' \n \t ';
        const config = coreConfig.normalize();
        expect(config.tracing.http.extraHttpHeadersToCapture).to.deep.equal([]);
      });
    });

    describe('HTTP exit 4xx error classification configuration', () => {
      describe('classifyAll4xxAsErrors', () => {
        it('should default to false', () => {
          const config = coreConfig.normalize();
          expect(config.tracing.http.exit.classifyAll4xxAsErrors).to.equal(false);
        });

        it('should accept in-code configuration (true)', () => {
          const config = coreConfig.normalize({
            userConfig: {
              tracing: {
                http: {
                  exit: {
                    classifyAll4xxAsErrors: true
                  }
                }
              }
            }
          });
          expect(config.tracing.http.exit.classifyAll4xxAsErrors).to.equal(true);
        });

        it('should accept in-code configuration (false)', () => {
          const config = coreConfig.normalize({
            userConfig: {
              tracing: {
                http: {
                  exit: {
                    classifyAll4xxAsErrors: false
                  }
                }
              }
            }
          });
          expect(config.tracing.http.exit.classifyAll4xxAsErrors).to.equal(false);
        });

        it('should accept env var "true"', () => {
          process.env.INSTANA_TRACING_HTTP_EXIT_CLASSIFY_ALL_4XX_AS_ERRORS = 'true';
          const config = coreConfig.normalize();
          expect(config.tracing.http.exit.classifyAll4xxAsErrors).to.equal(true);
        });

        it('should accept env var "false"', () => {
          process.env.INSTANA_TRACING_HTTP_EXIT_CLASSIFY_ALL_4XX_AS_ERRORS = 'false';
          const config = coreConfig.normalize();
          expect(config.tracing.http.exit.classifyAll4xxAsErrors).to.equal(false);
        });

        it('should fall back to default when env var is invalid', () => {
          process.env.INSTANA_TRACING_HTTP_EXIT_CLASSIFY_ALL_4XX_AS_ERRORS = 'not-a-boolean';
          const config = coreConfig.normalize();
          expect(config.tracing.http.exit.classifyAll4xxAsErrors).to.equal(false);
        });

        it('should give env var precedence over in-code configuration', () => {
          process.env.INSTANA_TRACING_HTTP_EXIT_CLASSIFY_ALL_4XX_AS_ERRORS = 'true';
          const config = coreConfig.normalize({
            userConfig: {
              tracing: {
                http: {
                  exit: {
                    classifyAll4xxAsErrors: false
                  }
                }
              }
            }
          });
          expect(config.tracing.http.exit.classifyAll4xxAsErrors).to.equal(true);
        });
      });

      describe('classifyAsErrors', () => {
        it('should default to an empty array', () => {
          const config = coreConfig.normalize();
          expect(config.tracing.http.exit.classifyAsErrors).to.deep.equal([]);
        });

        it('should accept an in-code array of 4xx status codes', () => {
          const config = coreConfig.normalize({
            userConfig: {
              tracing: {
                http: {
                  exit: {
                    classifyAsErrors: [401, 403]
                  }
                }
              }
            }
          });
          expect(config.tracing.http.exit.classifyAsErrors).to.deep.equal([401, 403]);
        });

        it('should parse status codes from env var (401,403)', () => {
          process.env.INSTANA_TRACING_HTTP_EXIT_CLASSIFY_AS_ERRORS = '401,403';
          const config = coreConfig.normalize();
          expect(config.tracing.http.exit.classifyAsErrors).to.deep.equal([401, 403]);
        });

        it('should handle whitespace around tokens in env var (401, 403)', () => {
          process.env.INSTANA_TRACING_HTTP_EXIT_CLASSIFY_AS_ERRORS = '401, 403';
          const config = coreConfig.normalize();
          expect(config.tracing.http.exit.classifyAsErrors).to.deep.equal([401, 403]);
        });

        it('should silently ignore invalid non-integer tokens (401,abc,403)', () => {
          process.env.INSTANA_TRACING_HTTP_EXIT_CLASSIFY_AS_ERRORS = '401,abc,403';
          const config = coreConfig.normalize();
          expect(config.tracing.http.exit.classifyAsErrors).to.deep.equal([401, 403]);
        });

        it('should silently ignore values outside the 400–499 range (399,500,600)', () => {
          process.env.INSTANA_TRACING_HTTP_EXIT_CLASSIFY_AS_ERRORS = '399,401,500,600';
          const config = coreConfig.normalize();
          expect(config.tracing.http.exit.classifyAsErrors).to.deep.equal([401]);
        });

        it('should resolve to empty array for an empty env var string', () => {
          process.env.INSTANA_TRACING_HTTP_EXIT_CLASSIFY_AS_ERRORS = '';
          const config = coreConfig.normalize();
          expect(config.tracing.http.exit.classifyAsErrors).to.deep.equal([]);
        });

        it('should preserve duplicate values from in-code configuration', () => {
          const config = coreConfig.normalize({
            userConfig: {
              tracing: {
                http: {
                  exit: {
                    classifyAsErrors: [401, 401, 403]
                  }
                }
              }
            }
          });
          expect(config.tracing.http.exit.classifyAsErrors).to.deep.equal([401, 401, 403]);
        });

        it('should give env var precedence over in-code configuration', () => {
          process.env.INSTANA_TRACING_HTTP_EXIT_CLASSIFY_AS_ERRORS = '403';
          const config = coreConfig.normalize({
            userConfig: {
              tracing: {
                http: {
                  exit: {
                    classifyAsErrors: [401]
                  }
                }
              }
            }
          });
          expect(config.tracing.http.exit.classifyAsErrors).to.deep.equal([403]);
        });

        it('should fall back to in-code configuration when env var is not set', () => {
          const config = coreConfig.normalize({
            userConfig: {
              tracing: {
                http: {
                  exit: {
                    classifyAsErrors: [422, 429]
                  }
                }
              }
            }
          });
          expect(config.tracing.http.exit.classifyAsErrors).to.deep.equal([422, 429]);
        });
      });
    });

    describe('stack trace configuration', () => {
      it('should accept numerical custom stack trace length', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { stackTraceLength: 666 } } });
        expect(config.tracing.stackTraceLength).to.equal(500);
      });
      it('should normalize numbers for custom stack trace length', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { stackTraceLength: -28.08 } } });

        expect(config.tracing.stackTraceLength).to.be.a('number');
        expect(config.tracing.stackTraceLength).to.equal(28);
      });

      it('should accept number-like strings for custom stack trace length', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { stackTraceLength: '1302' } } });
        expect(config.tracing.stackTraceLength).to.be.a('number');
        expect(config.tracing.stackTraceLength).to.equal(500);
      });

      it('should normalize number-like strings for custom stack trace length', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { stackTraceLength: '-16.04' } } });
        expect(config.tracing.stackTraceLength).to.be.a('number');
        expect(config.tracing.stackTraceLength).to.equal(16);
      });

      it('should reject non-numerical strings for custom stack trace length', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { stackTraceLength: 'three' } } });
        expect(config.tracing.stackTraceLength).to.be.a('number');
        expect(config.tracing.stackTraceLength).to.equal(10);
      });

      it('should reject custom stack trace length which is neither a number nor a string', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { stackTraceLength: false } } });
        expect(config.tracing.stackTraceLength).to.be.a('number');
        expect(config.tracing.stackTraceLength).to.equal(10);
      });

      it('should read stack trace length from INSTANA_STACK_TRACE_LENGTH', () => {
        process.env.INSTANA_STACK_TRACE_LENGTH = '3';
        const config = coreConfig.normalize();
        expect(config.tracing.stackTraceLength).to.equal(3);
      });

      it('should give precedence to INSTANA_STACK_TRACE_LENGTH over config', () => {
        process.env.INSTANA_STACK_TRACE_LENGTH = '5';
        const normalizedConfig = coreConfig.normalize({ userConfig: { tracing: { stackTraceLength: 20 } } });
        expect(normalizedConfig.tracing.stackTraceLength).to.equal(5);
        delete process.env.INSTANA_STACK_TRACE_LENGTH;
      });

      it('should use default stack trace mode', () => {
        const config = coreConfig.normalize();
        expect(config.tracing.stackTrace).to.equal('all');
      });

      it('should accept valid stack trace mode from config', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { global: { stackTrace: 'error' } } } });
        expect(config.tracing.stackTrace).to.equal('error');
      });

      it('should accept "none" stack trace mode from config', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { global: { stackTrace: 'none' } } } });
        expect(config.tracing.stackTrace).to.equal('none');
      });

      it('should normalize stack trace mode to lowercase from config', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { global: { stackTrace: 'ERROR' } } } });
        expect(config.tracing.stackTrace).to.equal('error');
      });

      it('should read stack trace mode from INSTANA_STACK_TRACE', () => {
        process.env.INSTANA_STACK_TRACE = 'error';
        const config = coreConfig.normalize();
        expect(config.tracing.stackTrace).to.equal('error');
      });

      it('should normalize stack trace mode to lowercase from INSTANA_STACK_TRACE', () => {
        process.env.INSTANA_STACK_TRACE = 'NONE';
        const config = coreConfig.normalize();
        expect(config.tracing.stackTrace).to.equal('none');
      });

      it('should give precedence to env INSTANA_STACK_TRACE over config', () => {
        process.env.INSTANA_STACK_TRACE = 'none';
        const config = coreConfig.normalize({ userConfig: { tracing: { global: { stackTrace: 'all' } } } });
        expect(config.tracing.stackTrace).to.equal('none');
      });

      it('should reject invalid stack trace mode from config and fallback to default', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { global: { stackTrace: 'invalid' } } } });
        expect(config.tracing.stackTrace).to.equal('all');
      });

      it('should reject invalid stack trace mode from INSTANA_STACK_TRACE and use default', () => {
        process.env.INSTANA_STACK_TRACE = 'invalid';
        const config = coreConfig.normalize();
        expect(config.tracing.stackTrace).to.equal('all');
      });

      it('should reject non-string stack trace mode from config', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { global: { stackTrace: 123 } } } });
        expect(config.tracing.stackTrace).to.equal('all');
      });

      it('should handle null stack trace mode from config', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { global: { stackTrace: null } } } });
        expect(config.tracing.stackTrace).to.equal('all');
      });

      it('should handle undefined stack trace mode from config', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { global: { stackTrace: undefined } } } });
        expect(config.tracing.stackTrace).to.equal('all');
      });

      it('should handle empty string stack trace mode from config', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { global: { stackTrace: '' } } } });
        expect(config.tracing.stackTrace).to.equal('all');
      });

      it('should handle boolean stack trace mode from config', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { global: { stackTrace: true } } } });
        expect(config.tracing.stackTrace).to.equal('all');
      });

      it('should handle object stack trace mode from config', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { global: { stackTrace: {} } } } });
        expect(config.tracing.stackTrace).to.equal('all');
      });

      it('should handle array stack trace mode from config', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { global: { stackTrace: ['error'] } } } });
        expect(config.tracing.stackTrace).to.equal('all');
      });

      it('should accept zero as valid stack trace length', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { stackTraceLength: 0 } } });
        expect(config.tracing.stackTraceLength).to.equal(0);
      });

      it('should handle negative stack trace length', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { stackTraceLength: -10 } } });
        expect(config.tracing.stackTraceLength).to.equal(10);
      });

      it('should handle very large negative stack trace length', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { stackTraceLength: -100 } } });
        expect(config.tracing.stackTraceLength).to.equal(100);
      });

      it('should handle stack trace length as positive float', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { stackTraceLength: 15.9 } } });
        expect(config.tracing.stackTraceLength).to.equal(16);
      });

      it('should handle stack trace length as negative float', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { stackTraceLength: -15.9 } } });
        expect(config.tracing.stackTraceLength).to.equal(16);
      });

      it('should handle stack trace length as string with leading zeros', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { stackTraceLength: '007' } } });
        expect(config.tracing.stackTraceLength).to.equal(7);
      });

      it('should handle stack trace length as string with whitespace', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { stackTraceLength: '  25  ' } } });
        expect(config.tracing.stackTraceLength).to.equal(25);
      });

      it('should handle stack trace length as string with plus sign', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { stackTraceLength: '+30' } } });
        expect(config.tracing.stackTraceLength).to.equal(30);
      });

      it('should reject stack trace length as null', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { stackTraceLength: null } } });
        expect(config.tracing.stackTraceLength).to.equal(10);
      });

      it('should reject stack trace length as undefined', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { stackTraceLength: undefined } } });
        expect(config.tracing.stackTraceLength).to.equal(10);
      });

      it('should reject stack trace length as empty string', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { stackTraceLength: '' } } });
        expect(config.tracing.stackTraceLength).to.equal(10);
      });

      it('should reject stack trace length as object', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { stackTraceLength: {} } } });
        expect(config.tracing.stackTraceLength).to.equal(10);
      });

      it('should reject stack trace length as array', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { stackTraceLength: [10] } } });
        expect(config.tracing.stackTraceLength).to.equal(10);
      });

      it('should handle stack trace length from INSTANA_STACK_TRACE_LENGTH as zero', () => {
        process.env.INSTANA_STACK_TRACE_LENGTH = '0';
        const config = coreConfig.normalize();
        expect(config.tracing.stackTraceLength).to.equal(0);
      });

      it('should handle stack trace length from INSTANA_STACK_TRACE_LENGTH with negative value', () => {
        process.env.INSTANA_STACK_TRACE_LENGTH = '-20';
        const config = coreConfig.normalize();
        expect(config.tracing.stackTraceLength).to.equal(20);
      });

      it('should handle stack trace length from INSTANA_STACK_TRACE_LENGTH exceeding max', () => {
        process.env.INSTANA_STACK_TRACE_LENGTH = '1000';
        const config = coreConfig.normalize();
        expect(config.tracing.stackTraceLength).to.equal(500);
      });

      it('should handle stack trace length from INSTANA_STACK_TRACE_LENGTH as float', () => {
        process.env.INSTANA_STACK_TRACE_LENGTH = '12.3';
        const config = coreConfig.normalize();
        expect(config.tracing.stackTraceLength).to.equal(12);
      });

      it('should reject invalid INSTANA_STACK_TRACE_LENGTH', () => {
        process.env.INSTANA_STACK_TRACE_LENGTH = 'not-a-number';
        const config = coreConfig.normalize();
        expect(config.tracing.stackTraceLength).to.equal(10);
      });

      it('should reject empty INSTANA_STACK_TRACE_LENGTH', () => {
        process.env.INSTANA_STACK_TRACE_LENGTH = '';
        const config = coreConfig.normalize();
        expect(config.tracing.stackTraceLength).to.equal(10);
      });

      it('should use default when INSTANA_STACK_TRACE passes validation but normalizer returns null', () => {
        const stackTraceNormalizers = require('../../src/config/normalizers/stackTrace');
        const original = stackTraceNormalizers.normalizeStackTraceModeFromEnv;
        stackTraceNormalizers.normalizeStackTraceModeFromEnv = () => null;

        process.env.INSTANA_STACK_TRACE = 'all';
        const config = coreConfig.normalize();
        expect(config.tracing.stackTrace).to.equal('all');

        stackTraceNormalizers.normalizeStackTraceModeFromEnv = original;
      });

      it('should use default when config stackTrace passes validation but normalizer returns null', () => {
        const stackTraceNormalizers = require('../../src/config/normalizers/stackTrace');
        const original = stackTraceNormalizers.normalizeStackTraceMode;
        stackTraceNormalizers.normalizeStackTraceMode = () => null;

        const config = coreConfig.normalize({ userConfig: { tracing: { global: { stackTrace: 'all' } } } });
        expect(config.tracing.stackTrace).to.equal('all');

        stackTraceNormalizers.normalizeStackTraceMode = original;
      });

      it('should use default when INSTANA_STACK_TRACE_LENGTH passes validation but normalizer returns null', () => {
        const stackTraceNormalizers = require('../../src/config/normalizers/stackTrace');
        const original = stackTraceNormalizers.normalizeStackTraceLengthFromEnv;
        stackTraceNormalizers.normalizeStackTraceLengthFromEnv = () => null;

        process.env.INSTANA_STACK_TRACE_LENGTH = '10';
        const config = coreConfig.normalize();
        expect(config.tracing.stackTraceLength).to.equal(10);

        stackTraceNormalizers.normalizeStackTraceLengthFromEnv = original;
      });

      it('should use default when config stackTraceLength passes validation but normalizer returns null', () => {
        const stackTraceNormalizers = require('../../src/config/normalizers/stackTrace');
        const original = stackTraceNormalizers.normalizeStackTraceLength;
        stackTraceNormalizers.normalizeStackTraceLength = () => null;

        const config = coreConfig.normalize({ userConfig: { tracing: { global: { stackTraceLength: 20 } } } });
        expect(config.tracing.stackTraceLength).to.equal(10);

        stackTraceNormalizers.normalizeStackTraceLength = original;
      });

      it('should reject INSTANA_STACK_TRACE_LENGTH with only whitespace', () => {
        process.env.INSTANA_STACK_TRACE_LENGTH = '   ';
        const config = coreConfig.normalize();
        expect(config.tracing.stackTraceLength).to.equal(10);
      });

      it('should handle INSTANA_STACK_TRACE_LENGTH with mixed valid and invalid characters', () => {
        process.env.INSTANA_STACK_TRACE_LENGTH = '15abc';
        const config = coreConfig.normalize();
        expect(config.tracing.stackTraceLength).to.equal(15);
      });

      it('should return null from normalizeStackTraceLength when value is valid but normalized is null', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              global: {
                stackTraceLength: Infinity
              }
            }
          }
        });
        expect(config.tracing.stackTraceLength).to.equal(10);
      });

      it('should handle both INSTANA_STACK_TRACE and INSTANA_STACK_TRACE_LENGTH together', () => {
        process.env.INSTANA_STACK_TRACE = 'error';
        process.env.INSTANA_STACK_TRACE_LENGTH = '25';
        const config = coreConfig.normalize();
        expect(config.tracing.stackTrace).to.equal('error');
        expect(config.tracing.stackTraceLength).to.equal(25);
      });

      it('should handle config with both stackTrace and stackTraceLength', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              global: {
                stackTrace: 'none',
                stackTraceLength: 30
              }
            }
          }
        });
        expect(config.tracing.stackTrace).to.equal('none');
        expect(config.tracing.stackTraceLength).to.equal(30);
      });

      it('should give precedence to env vars for both stack trace settings over config', () => {
        process.env.INSTANA_STACK_TRACE = 'error';
        process.env.INSTANA_STACK_TRACE_LENGTH = '15';
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              global: {
                stackTrace: 'all',
                stackTraceLength: 40
              }
            }
          }
        });
        expect(config.tracing.stackTrace).to.equal('error');
        expect(config.tracing.stackTraceLength).to.equal(15);
      });

      it('should use INSTANA_STACK_TRACE_LENGTH when STACK_TRACE_LENGTH is not set', () => {
        process.env.INSTANA_STACK_TRACE_LENGTH = '18';
        const config = coreConfig.normalize();
        expect(config.tracing.stackTraceLength).to.equal(18);
        delete process.env.INSTANA_STACK_TRACE_LENGTH;
      });
    });

    describe('disabling instrumentations and groups', () => {
      it('should not disable individual instrumentations by default', () => {
        const config = coreConfig.normalize();
        expect(config.tracing.disable).to.deep.equal({});
      });
      it('should disable individual instrumentations via disable config', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              disable: ['graphQL', 'GRPC']
            }
          }
        });
        expect(config.tracing.disable.instrumentations).to.deep.equal(['graphql', 'grpc']);
      });

      it('should disable individual instrumentations via disable.instrumentations config', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              disable: { instrumentations: ['graphQL', 'GRPC'] }
            }
          }
        });
        expect(config.tracing.disable.instrumentations).to.deep.equal(['graphql', 'grpc']);
      });

      it('env var INSTANA_TRACING_DISABLE_INSTRUMENTATIONS over config', () => {
        process.env.INSTANA_TRACING_DISABLE_INSTRUMENTATIONS = 'foo, bar';
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              disable: { instrumentations: ['baz', 'fizz'] }
            }
          }
        });
        expect(config.tracing.disable.instrumentations).to.deep.equal(['foo', 'bar']);
      });

      it('should disable multiple instrumentations via env var INSTANA_TRACING_DISABLE_INSTRUMENTATIONS', () => {
        process.env.INSTANA_TRACING_DISABLE_INSTRUMENTATIONS = 'graphQL   , GRPC, http';
        const config = coreConfig.normalize();
        expect(config.tracing.disable.instrumentations).to.deep.equal(['graphql', 'grpc', 'http']);
      });

      it('should handle single instrumentations via INSTANA_TRACING_DISABLE_INSTRUMENTATIONS', () => {
        process.env.INSTANA_TRACING_DISABLE_INSTRUMENTATIONS = 'console';
        const config = coreConfig.normalize();
        expect(config.tracing.disable.instrumentations).to.deep.equal(['console']);
      });

      it('should trim whitespace from tracer names', () => {
        process.env.INSTANA_TRACING_DISABLE_INSTRUMENTATIONS = '  graphql  ,  grpc  ';
        const config = coreConfig.normalize();
        expect(config.tracing.disable.instrumentations).to.deep.equal(['graphql', 'grpc']);
      });

      it('should disable individual groups via disable config', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              disable: { groups: ['logging'] }
            }
          }
        });
        expect(config.tracing.disable.groups).to.deep.equal(['logging']);
      });

      it('config should disable when env var INSTANA_TRACING_DISABLE_GROUPS is set', () => {
        process.env.INSTANA_TRACING_DISABLE_GROUPS = 'frameworks, databases';
        const config = coreConfig.normalize({});
        expect(config.tracing.disable.groups).to.deep.equal(['frameworks', 'databases']);
      });

      it('env var should take precedence over config when disabling groups', () => {
        process.env.INSTANA_TRACING_DISABLE_GROUPS = 'frameworks, databases';
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              disable: { groups: ['LOGGING'] }
            }
          }
        });
        expect(config.tracing.disable.groups).to.deep.equal(['frameworks', 'databases']);
      });

      it('should disable instrumentations and groups when both configured', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              disable: { groups: ['LOGGING'], instrumentations: ['redis', 'kafka'] }
            }
          }
        });
        expect(config.tracing.disable.groups).to.deep.equal(['logging']);
        expect(config.tracing.disable.instrumentations).to.deep.equal(['redis', 'kafka']);
      });

      it('should disable instrumentations and groups when both env variables provided', () => {
        process.env.INSTANA_TRACING_DISABLE_INSTRUMENTATIONS = 'redis';
        process.env.INSTANA_TRACING_DISABLE_GROUPS = 'logging';
        const config = coreConfig.normalize();
        expect(config.tracing.disable.instrumentations).to.deep.equal(['redis']);
        expect(config.tracing.disable.groups).to.deep.equal(['logging']);
      });

      it('should disable all tracing via INSTANA_TRACING_DISABLE', () => {
        process.env.INSTANA_TRACING_DISABLE = true;
        const config = coreConfig.normalize();
        expect(config.tracing.enabled).to.be.false;
        expect(config.tracing.disable).to.deep.equal({});
        expect(config.tracing.automaticTracingEnabled).to.be.false;
      });

      it('should disable all tracing via config tracing.disable', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              disable: true
            }
          }
        });
        expect(config.tracing.enabled).to.be.false;
        expect(config.tracing.disable).to.deep.equal({});
        expect(config.tracing.automaticTracingEnabled).to.be.false;
      });
    });

    describe('span batching', () => {
      // delete this test when we switch to opt-out
      it('should enable span batching via config in transition phase', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { spanBatchingEnabled: true } } });
        expect(config.tracing.spanBatchingEnabled).to.be.true;
      });

      // delete this test when we switch to opt-out
      it('should enable span batching via INSTANA_SPANBATCHING_ENABLED in transition phase', () => {
        process.env.INSTANA_SPANBATCHING_ENABLED = 'true';
        const config = coreConfig.normalize();
        expect(config.tracing.spanBatchingEnabled).to.be.true;
      });

      it('should ignore non-boolean span batching config value', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { spanBatchingEnabled: 73 } } });
        // test needs to be updated once we switch to opt-out
        expect(config.tracing.spanBatchingEnabled).to.be.false;
      });

      it('should disable span batching', () => {
        // test only becomes relevant once we switch to opt-out
        const config = coreConfig.normalize({ userConfig: { tracing: { spanBatchingEnabled: false } } });
        expect(config.tracing.spanBatchingEnabled).to.be.false;
      });

      it('should disable span batching via INSTANA_DISABLE_SPANBATCHING', () => {
        // test only becomes relevant once we switch to opt-out
        process.env.INSTANA_DISABLE_SPANBATCHING = 'true';
        const config = coreConfig.normalize();
        expect(config.tracing.spanBatchingEnabled).to.be.false;
      });

      it('should use default (false) for spanBatchingEnabled when neither env nor config is set', () => {
        const config = coreConfig.normalize({});
        expect(config.tracing.spanBatchingEnabled).to.be.false;
      });

      it('should give precedence to INSTANA_SPANBATCHING_ENABLED env var set to true over config set to false', () => {
        process.env.INSTANA_SPANBATCHING_ENABLED = 'true';
        const config = coreConfig.normalize({ userConfig: { tracing: { spanBatchingEnabled: false } } });
        expect(config.tracing.spanBatchingEnabled).to.be.true;
      });

      it('should give precedence to INSTANA_SPANBATCHING_ENABLED env var set to false over config set to true', () => {
        process.env.INSTANA_SPANBATCHING_ENABLED = 'false';
        const config = coreConfig.normalize({ userConfig: { tracing: { spanBatchingEnabled: true } } });
        expect(config.tracing.spanBatchingEnabled).to.be.false;
      });
    });

    describe('W3C trace correlation', () => {
      it('should disable W3C correlation via config.tracing.disableW3cCorrelation', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { disableW3cCorrelation: true } } });
        expect(config.tracing.disableW3cCorrelation).to.be.true;
      });

      it('should disable W3C correlation via INSTANA_TRACING_DISABLE_W3C_CORRELATION', () => {
        process.env.INSTANA_TRACING_DISABLE_W3C_CORRELATION = 'true';
        const config = coreConfig.normalize();
        expect(config.tracing.disableW3cCorrelation).to.be.true;
      });

      it('should disable W3C correlation via INSTANA_TRACING_DISABLE_W3C_CORRELATION even when set to "false"', () => {
        process.env.INSTANA_TRACING_DISABLE_W3C_CORRELATION = 'false'; // any non-empty string will disable, even "false"!
        const config = coreConfig.normalize();
        expect(config.tracing.disableW3cCorrelation).to.be.true;
      });

      it('should use default (false) for disableW3cCorrelation when neither env nor config is set', () => {
        const config = coreConfig.normalize({});
        expect(config.tracing.disableW3cCorrelation).to.be.false;
      });

      it('should give precedence to INSTANA_TRACING_DISABLE_W3C_CORRELATION env var over in-code config', () => {
        process.env.INSTANA_TRACING_DISABLE_W3C_CORRELATION = 'any-value';
        const config = coreConfig.normalize({ userConfig: { tracing: { disableW3cCorrelation: false } } });
        expect(config.tracing.disableW3cCorrelation).to.be.true;
      });

      describe('deprecated: INSTANA_DISABLE_W3C_TRACE_CORRELATION', () => {
        it('should still work via the deprecated env var', () => {
          process.env.INSTANA_DISABLE_W3C_TRACE_CORRELATION = 'true';
          const config = coreConfig.normalize();
          expect(config.tracing.disableW3cCorrelation).to.be.true;
        });

        it('should give precedence to new env var over the deprecated one', () => {
          process.env.INSTANA_TRACING_DISABLE_W3C_CORRELATION = 'true';
          process.env.INSTANA_DISABLE_W3C_TRACE_CORRELATION = 'false';
          const config = coreConfig.normalize();
          expect(config.tracing.disableW3cCorrelation).to.be.true;
        });
      });

      describe('deprecated: config.tracing.disableW3cTraceCorrelation', () => {
        it('should still work via the deprecated in-code config option', () => {
          const config = coreConfig.normalize({ userConfig: { tracing: { disableW3cTraceCorrelation: true } } });
          expect(config.tracing.disableW3cCorrelation).to.be.true;
        });

        it('should give precedence to new in-code option over the deprecated one when both are set', () => {
          const config = coreConfig.normalize({
            userConfig: { tracing: { disableW3cCorrelation: true, disableW3cTraceCorrelation: false } }
          });
          expect(config.tracing.disableW3cCorrelation).to.be.true;
        });

        it('should use deprecated value as false when only deprecated is set to false', () => {
          const config = coreConfig.normalize({ userConfig: { tracing: { disableW3cTraceCorrelation: false } } });
          expect(config.tracing.disableW3cCorrelation).to.be.false;
        });
      });
    });

    describe('W3C propagation', () => {
      it('should disable W3C propagation', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { disableW3cPropagation: true } } });
        expect(config.tracing.disableW3cPropagation).to.be.true;
      });

      it('should disable W3C propagation via INSTANA_TRACING_DISABLE_W3C_PROPAGATION', () => {
        process.env.INSTANA_TRACING_DISABLE_W3C_PROPAGATION = 'true';
        const config = coreConfig.normalize();
        expect(config.tracing.disableW3cPropagation).to.be.true;
      });

      it('should disable W3C correlation and propagation via INSTANA_TRACING_DISABLE_W3C', () => {
        process.env.INSTANA_TRACING_DISABLE_W3C = 'true';
        const config = coreConfig.normalize();
        expect(config.tracing.disableW3cCorrelation).to.be.true;
        expect(config.tracing.disableW3cPropagation).to.be.true;
      });

      it('should not disable W3C correlation and propagation via INSTANA_TRACING_DISABLE_W3C when not set', () => {
        const config = coreConfig.normalize({});
        expect(config.tracing.disableW3cCorrelation).to.be.false;
        expect(config.tracing.disableW3cPropagation).to.be.false;
      });

      it('should disable W3C correlation and propagation via INSTANA_TRACING_DISABLE_W3C when set to false', () => {
        process.env.INSTANA_TRACING_DISABLE_W3C = 'false';
        const config = coreConfig.normalize({});
        expect(config.tracing.disableW3cCorrelation).to.be.true;
        expect(config.tracing.disableW3cPropagation).to.be.true;
      });

      it('should not disable W3C correlation and propagation via INSTANA_TRACING_DISABLE_W3C when set to an empty string', () => {
        process.env.INSTANA_TRACING_DISABLE_W3C = '';
        const config = coreConfig.normalize({});
        expect(config.tracing.disableW3cCorrelation).to.be.false;
        expect(config.tracing.disableW3cPropagation).to.be.false;
      });

      it('should disable W3C correlation and propagation via config.tracing.disableW3c', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { disableW3c: true } } });
        expect(config.tracing.disableW3cCorrelation).to.be.true;
        expect(config.tracing.disableW3cPropagation).to.be.true;
      });

      it('should not disable W3C correlation and propagation via config.tracing.disableW3c when false', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { disableW3c: false } } });
        expect(config.tracing.disableW3cCorrelation).to.be.false;
        expect(config.tracing.disableW3cPropagation).to.be.false;
      });

      it('should give precedence to INSTANA_TRACING_DISABLE_W3C env var over config.tracing.disableW3c', () => {
        process.env.INSTANA_TRACING_DISABLE_W3C = 'true';
        const config = coreConfig.normalize({ userConfig: { tracing: { disableW3c: false } } });
        expect(config.tracing.disableW3cCorrelation).to.be.true;
        expect(config.tracing.disableW3cPropagation).to.be.true;
      });

      it('should use default (false) for disableW3cPropagation when neither env nor config is set', () => {
        const config = coreConfig.normalize({});
        expect(config.tracing.disableW3cPropagation).to.be.false;
      });

      it('should give precedence to INSTANA_TRACING_DISABLE_W3C_PROPAGATION env var over config', () => {
        process.env.INSTANA_TRACING_DISABLE_W3C_PROPAGATION = 'true';
        const config = coreConfig.normalize({ userConfig: { tracing: { disableW3cPropagation: false } } });
        expect(config.tracing.disableW3cPropagation).to.be.true;
      });
    });

    describe('Kafka trace correlation', () => {
      it('should disable Kafka trace correlation', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { kafka: { traceCorrelation: false } } } });
        expect(config.tracing.kafka.traceCorrelation).to.be.false;
      });

      it('should disable Kafka trace correlation via INSTANA_KAFKA_TRACE_CORRELATION', () => {
        process.env.INSTANA_KAFKA_TRACE_CORRELATION = 'false';
        const config = coreConfig.normalize();
        expect(config.tracing.kafka.traceCorrelation).to.be.false;
      });

      it('should use default (true) for kafka.traceCorrelation when neither env nor config is set', () => {
        const config = coreConfig.normalize({});
        expect(config.tracing.kafka.traceCorrelation).to.be.true;
      });

      it('should give precedence to INSTANA_KAFKA_TRACE_CORRELATION env var set to false over config set to true', () => {
        process.env.INSTANA_KAFKA_TRACE_CORRELATION = 'false';
        const config = coreConfig.normalize({ userConfig: { tracing: { kafka: { traceCorrelation: true } } } });
        expect(config.tracing.kafka.traceCorrelation).to.be.false;
      });

      it('should give precedence to INSTANA_KAFKA_TRACE_CORRELATION env var set to true over config set to false', () => {
        process.env.INSTANA_KAFKA_TRACE_CORRELATION = 'true';
        const config = coreConfig.normalize({ userConfig: { tracing: { kafka: { traceCorrelation: false } } } });
        expect(config.tracing.kafka.traceCorrelation).to.be.true;
      });
    });

    describe('OpenTelemetry configuration', () => {
      it('should disable opentelemetry if config is set', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: { useOpentelemetry: false }
          }
        });
        expect(config.tracing.useOpentelemetry).to.equal(false);
      });

      it('should enable opentelemetry if config is set', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: { useOpentelemetry: true }
          }
        });
        expect(config.tracing.useOpentelemetry).to.equal(true);
      });

      it('should disable opentelemetry if INSTANA_DISABLE_USE_OPENTELEMETRY is set', () => {
        process.env.INSTANA_DISABLE_USE_OPENTELEMETRY = 'true';
        const config = coreConfig.normalize();
        expect(config.tracing.useOpentelemetry).to.equal(false);
      });

      it('should enable opentelemetry if INSTANA_DISABLE_USE_OPENTELEMETRY is set', () => {
        process.env.INSTANA_DISABLE_USE_OPENTELEMETRY = 'false';
        const config = coreConfig.normalize();
        expect(config.tracing.useOpentelemetry).to.equal(true);
      });

      it('should use default (true) for useOpentelemetry when neither env nor config is set', () => {
        const config = coreConfig.normalize({});
        expect(config.tracing.useOpentelemetry).to.be.true;
      });

      it('should give precedence to INSTANA_DISABLE_USE_OPENTELEMETRY env var set to true over config set to true', () => {
        process.env.INSTANA_DISABLE_USE_OPENTELEMETRY = 'true';
        const config = coreConfig.normalize({ userConfig: { tracing: { useOpentelemetry: true } } });
        expect(config.tracing.useOpentelemetry).to.be.false;
      });

      it('should give precedence to INSTANA_DISABLE_USE_OPENTELEMETRY env var set to false over config set to false', () => {
        process.env.INSTANA_DISABLE_USE_OPENTELEMETRY = 'false';
        const config = coreConfig.normalize({ userConfig: { tracing: { useOpentelemetry: false } } });
        expect(config.tracing.useOpentelemetry).to.be.true;
      });
    });

    describe('secrets configuration', () => {
      it('should accept custom secrets config', () => {
        const config = coreConfig.normalize({
          userConfig: {
            secrets: {
              matcherMode: 'equals',
              keywords: ['custom-secret', 'sheesh']
            }
          }
        });
        expect(config.secrets.matcherMode).to.equal('equals');
        expect(config.secrets.keywords).to.deep.equal(['custom-secret', 'sheesh']);
      });

      it("should set keywords to empty array for matcher mode 'none'", () => {
        const config = coreConfig.normalize({
          userConfig: {
            secrets: {
              matcherMode: 'none'
            }
          }
        });
        expect(config.secrets.matcherMode).to.equal('none');
        expect(config.secrets.keywords).to.deep.equal([]);
      });

      it('should reject non-string matcher mode', () => {
        const config = coreConfig.normalize({ userConfig: { secrets: { matcherMode: 43 } } });
        expect(config.secrets.matcherMode).to.equal('contains-ignore-case');
        expect(config.secrets.keywords).to.deep.equal(['key', 'pass', 'secret']);
      });

      it('should reject unknown matcher mode from config', () => {
        const config = coreConfig.normalize({ userConfig: { secrets: { matcherMode: 'whatever' } } });
        expect(config.secrets.matcherMode).to.equal('contains-ignore-case');
        expect(config.secrets.keywords).to.deep.equal(['key', 'pass', 'secret']);
      });

      it('should reject non-array keywords', () => {
        const config = coreConfig.normalize({ userConfig: { secrets: { keywords: 'yes' } } });
        expect(config.secrets.matcherMode).to.equal('contains-ignore-case');
        expect(config.secrets.keywords).to.deep.equal(['key', 'pass', 'secret']);
      });

      it('should parse secrets from env var', () => {
        process.env.INSTANA_SECRETS = ' eQuaLs-igNore-case  :  concealed  ,  hush  ';
        const config = coreConfig.normalize();
        expect(config.secrets.matcherMode).to.equal('equals-ignore-case');
        expect(config.secrets.keywords).to.deep.equal(['concealed', 'hush']);
      });

      it('must use default secrets when INSTANA_SECRETS is invalid', () => {
        process.env.INSTANA_SECRETS = 'whatever';
        const config = coreConfig.normalize();
        expect(config.secrets.matcherMode).to.equal('contains-ignore-case');
        expect(config.secrets.keywords).to.deep.equal(['key', 'pass', 'secret']);
      });

      it("must accept INSTANA_SECRETS without secrets list if matcher mode is 'none'", () => {
        process.env.INSTANA_SECRETS = 'NONE';
        const config = coreConfig.normalize();
        expect(config.secrets.matcherMode).to.equal('none');
        expect(config.secrets.keywords).to.deep.equal([]);
      });

      it('should reject unknown matcher mode from INSTANA_SECRETS', () => {
        process.env.INSTANA_SECRETS = 'unknown-matcher:nope,never';
        const config = coreConfig.normalize();
        expect(config.secrets.matcherMode).to.equal('contains-ignore-case');
        expect(config.secrets.keywords).to.deep.equal(['nope', 'never']);
      });

      it('should prioritize ENV over in-code for matcherMode', () => {
        process.env.INSTANA_SECRETS = 'equals:env-secret';
        const config = coreConfig.normalize({
          userConfig: {
            secrets: {
              matcherMode: 'regex',
              keywords: ['incode-secret']
            }
          }
        });
        expect(config.secrets.matcherMode).to.equal('equals');
        expect(config.secrets.keywords).to.deep.equal(['env-secret']);
      });

      it('should prioritize ENV over in-code for keywords', () => {
        process.env.INSTANA_SECRETS = 'contains:env-keyword1,env-keyword2';
        const config = coreConfig.normalize({
          userConfig: {
            secrets: {
              matcherMode: 'equals',
              keywords: ['incode-keyword']
            }
          }
        });
        expect(config.secrets.keywords).to.deep.equal(['env-keyword1', 'env-keyword2']);
      });

      it('should use in-code when ENV is not set', () => {
        delete process.env.INSTANA_SECRETS;
        const config = coreConfig.normalize({
          userConfig: {
            secrets: {
              matcherMode: 'regex',
              keywords: ['incode-secret']
            }
          }
        });
        expect(config.secrets.matcherMode).to.equal('regex');
        expect(config.secrets.keywords).to.deep.equal(['incode-secret']);
      });

      it('should use DEFAULT when neither ENV nor in-code is set', () => {
        delete process.env.INSTANA_SECRETS;
        const config = coreConfig.normalize({
          userConfig: {}
        });
        expect(config.secrets.matcherMode).to.equal('contains-ignore-case');
        expect(config.secrets.keywords).to.deep.equal(['key', 'pass', 'secret']);
      });

      it('should track DEFAULT source when invalid matcherMode is provided', () => {
        const config = coreConfig.normalize({
          userConfig: {
            secrets: {
              matcherMode: 'invalid-matcher'
            }
          }
        });
        expect(config.secrets.matcherMode).to.equal('contains-ignore-case');
      });

      it('should track DEFAULT source when invalid keywords are provided', () => {
        const config = coreConfig.normalize({
          userConfig: {
            secrets: {
              keywords: 'not-an-array'
            }
          }
        });
        expect(config.secrets.keywords).to.deep.equal(['key', 'pass', 'secret']);
      });

      it('should handle matcherMode=none', () => {
        const config = coreConfig.normalize({
          userConfig: {
            secrets: {
              matcherMode: 'none'
            }
          }
        });
        expect(config.secrets.matcherMode).to.equal('none');
        expect(config.secrets.keywords).to.deep.equal([]);
      });

      it('should handle ENV matcherMode=none', () => {
        process.env.INSTANA_SECRETS = 'none';
        const config = coreConfig.normalize({
          userConfig: {
            secrets: {
              matcherMode: 'equals',
              keywords: ['should-be-ignored']
            }
          }
        });
        expect(config.secrets.matcherMode).to.equal('none');
        expect(config.secrets.keywords).to.deep.equal([]);
      });
    });

    describe('package.json path configuration', () => {
      it('should accept packageJsonPath', () => {
        const config = coreConfig.normalize({ userConfig: { packageJsonPath: './something' } });
        expect(config.packageJsonPath).to.equal('./something');
      });

      it('should not accept packageJsonPath', () => {
        const config = coreConfig.normalize({ userConfig: { packageJsonPath: 1234 } });
        expect(config.packageJsonPath).to.not.exist;
      });

      it('should accept INSTANA_PACKAGE_JSON_PATH', () => {
        process.env.INSTANA_PACKAGE_JSON_PATH = '/my/path';
        const config = coreConfig.normalize({});
        expect(config.packageJsonPath).to.equal('/my/path');
      });

      it('should use default (null) when neither env nor config is set', () => {
        const config = coreConfig.normalize({});
        expect(config.packageJsonPath).to.be.null;
      });

      it('should give precedence to INSTANA_PACKAGE_JSON_PATH env var over config', () => {
        process.env.INSTANA_PACKAGE_JSON_PATH = '/env/path/package.json';
        const config = coreConfig.normalize({ userConfig: { packageJsonPath: '/config/path/package.json' } });
        expect(config.packageJsonPath).to.equal('/env/path/package.json');
      });
    });

    describe('allow root exit span', () => {
      it('should disable allow root exit span if config is set to false', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: { allowRootExitSpan: false }
          }
        });
        expect(config.tracing.allowRootExitSpan).to.equal(false);
      });

      it('should enable allow root exit span if config is set to true', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: { allowRootExitSpan: true }
          }
        });
        expect(config.tracing.allowRootExitSpan).to.equal(true);
      });
      it('should disable allow root exit span if INSTANA_ALLOW_ROOT_EXIT_SPAN is not set', () => {
        process.env.INSTANA_ALLOW_ROOT_EXIT_SPAN = false;
        const config = coreConfig.normalize();
        expect(config.tracing.allowRootExitSpan).to.equal(false);
      });

      it('should enable allow root exit span if INSTANA_ALLOW_ROOT_EXIT_SPAN is set to true', () => {
        process.env.INSTANA_ALLOW_ROOT_EXIT_SPAN = true;
        const config = coreConfig.normalize();
        expect(config.tracing.allowRootExitSpan).to.equal(true);
      });

      it('should use default (false) for allowRootExitSpan when neither env nor config is set', () => {
        const config = coreConfig.normalize({});
        expect(config.tracing.allowRootExitSpan).to.be.false;
      });

      it('should give precedence to INSTANA_ALLOW_ROOT_EXIT_SPAN env var set to true over config set to false', () => {
        process.env.INSTANA_ALLOW_ROOT_EXIT_SPAN = 'true';
        const config = coreConfig.normalize({ userConfig: { tracing: { allowRootExitSpan: false } } });
        expect(config.tracing.allowRootExitSpan).to.be.true;
      });

      it('should give precedence to INSTANA_ALLOW_ROOT_EXIT_SPAN env var set to false over config set to true', () => {
        process.env.INSTANA_ALLOW_ROOT_EXIT_SPAN = 'false';
        const config = coreConfig.normalize({ userConfig: { tracing: { allowRootExitSpan: true } } });
        expect(config.tracing.allowRootExitSpan).to.be.false;
      });
    });

    describe('ignore endpoints configuration', () => {
      it('should not set ignore endpoints tracers by default', () => {
        const config = coreConfig.normalize();
        expect(config.tracing.ignoreEndpoints).to.deep.equal({});
      });

      it('should apply ignore endpoints if the INSTANA_IGNORE_ENDPOINTS is set and valid', () => {
        process.env.INSTANA_IGNORE_ENDPOINTS = 'redis:get,set;';
        const config = coreConfig.normalize();

        expect(config.tracing.ignoreEndpoints).to.deep.equal({ redis: [{ methods: ['get', 'set'] }] });
      });

      it('should correctly parse INSTANA_IGNORE_ENDPOINTS containing multiple services and endpoints', () => {
        process.env.INSTANA_IGNORE_ENDPOINTS = 'redis:get,set; dynamodb:query';
        const config = coreConfig.normalize();
        expect(config.tracing.ignoreEndpoints).to.deep.equal({
          redis: [{ methods: ['get', 'set'] }],
          dynamodb: [{ methods: ['query'] }]
        });
      });

      it('should fallback to default if INSTANA_IGNORE_ENDPOINTS is set but has an invalid format', () => {
        process.env.INSTANA_IGNORE_ENDPOINTS = '"redis=get,set"';
        const config = coreConfig.normalize();
        expect(config.tracing.ignoreEndpoints).to.deep.equal({});
      });

      it('should apply ignore endpoints via config', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              ignoreEndpoints: { redis: ['get'] }
            }
          }
        });
        expect(config.tracing.ignoreEndpoints).to.deep.equal({ redis: [{ methods: ['get'] }] });
      });
      it('should apply multiple ignore endpoints via config', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              ignoreEndpoints: { redis: ['GET', 'TYPE'] }
            }
          }
        });
        expect(config.tracing.ignoreEndpoints).to.deep.equal({ redis: [{ methods: ['get', 'type'] }] });
      });
      it('should apply ignore endpoints via config for multiple packages', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              ignoreEndpoints: { redis: ['get'], dynamodb: ['querey'] }
            }
          }
        });
        expect(config.tracing.ignoreEndpoints).to.deep.equal({
          redis: [{ methods: ['get'] }],
          dynamodb: [{ methods: ['querey'] }]
        });
      });

      it('should normalize case and trim spaces in method names and endpoint paths', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              ignoreEndpoints: {
                redis: ['  GET ', 'TyPe'],
                kafka: [{ methods: ['  PUBLISH  '], endpoints: [' Topic1 ', 'TOPIC2 '] }]
              }
            }
          }
        });
        expect(config.tracing.ignoreEndpoints).to.deep.equal({
          redis: [{ methods: ['get', 'type'] }],
          kafka: [{ methods: ['publish'], endpoints: ['topic1', 'topic2'] }]
        });
      });

      it('should return an empty list if all configurations are invalid', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              ignoreEndpoints: { redis: {}, kafka: true, mysql: null }
            }
          }
        });
        expect(config.tracing.ignoreEndpoints).to.deep.equal({
          redis: [],
          kafka: [],
          mysql: []
        });
      });

      it('should normalize objects when unsupported additional fields applied', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              ignoreEndpoints: {
                redis: [{ extra: 'data' }],
                kafka: [{ methods: ['publish'], extra: 'info' }]
              }
            }
          }
        });
        expect(config.tracing.ignoreEndpoints).to.deep.equal({
          redis: [],
          kafka: [{ methods: ['publish'] }]
        });
      });

      it('should normalize objects with only methods and no endpoints', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              ignoreEndpoints: {
                kafka: [{ methods: ['PUBLISH'] }]
              }
            }
          }
        });
        expect(config.tracing.ignoreEndpoints).to.deep.equal({
          kafka: [{ methods: ['publish'] }]
        });
      });

      it('should normalize objects with only endpoints and no methods', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              ignoreEndpoints: {
                kafka: [{ endpoints: ['Topic1'] }]
              }
            }
          }
        });
        expect(config.tracing.ignoreEndpoints).to.deep.equal({
          kafka: [{ endpoints: ['topic1'] }]
        });
      });

      it('should normalize objects where methods or endpoints are invalid types', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              ignoreEndpoints: {
                kafka: [{ methods: 123, endpoints: 'invalid' }]
              }
            }
          }
        });
        expect(config.tracing.ignoreEndpoints).to.deep.equal({});
      });

      it('should handle ignoreEndpoints when config is an array instead of object', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              ignoreEndpoints: ['redis', 'kafka']
            }
          }
        });
        expect(config.tracing.ignoreEndpoints).to.deep.equal({});
      });

      it('should handle ignoreEndpoints when config is a non-object type', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              ignoreEndpoints: 'invalid-string'
            }
          }
        });
        expect(config.tracing.ignoreEndpoints).to.deep.equal({});
      });

      it('should return false when INSTANA_IGNORE_ENDPOINTS_DISABLE_SUPPRESSION is not set', () => {
        const config = coreConfig.normalize();
        expect(config.tracing.ignoreEndpointsDisableSuppression).to.equal(false);
      });

      it('should return true when INSTANA_IGNORE_ENDPOINTS_DISABLE_SUPPRESSION is set to true', () => {
        process.env.INSTANA_IGNORE_ENDPOINTS_DISABLE_SUPPRESSION = true;
        const config = coreConfig.normalize();
        expect(config.tracing.ignoreEndpointsDisableSuppression).to.equal(true);
      });

      it('should use default (false) for ignoreEndpointsDisableSuppression when neither env nor config is set', () => {
        const config = coreConfig.normalize({});
        expect(config.tracing.ignoreEndpointsDisableSuppression).to.be.false;
      });

      it('should give precedence to INSTANA_IGNORE_ENDPOINTS_DISABLE_SUPPRESSION env var set to true over config set to false', () => {
        process.env.INSTANA_IGNORE_ENDPOINTS_DISABLE_SUPPRESSION = 'true';
        const config = coreConfig.normalize({ userConfig: { tracing: { ignoreEndpointsDisableSuppression: false } } });
        expect(config.tracing.ignoreEndpointsDisableSuppression).to.be.true;
      });

      it('should give precedence to INSTANA_IGNORE_ENDPOINTS_DISABLE_SUPPRESSION env var set to false over config set to true', () => {
        process.env.INSTANA_IGNORE_ENDPOINTS_DISABLE_SUPPRESSION = 'false';
        const config = coreConfig.normalize({ userConfig: { tracing: { ignoreEndpointsDisableSuppression: true } } });
        expect(config.tracing.ignoreEndpointsDisableSuppression).to.be.false;
      });

      describe('when testing ignore endpoints reading from INSTANA_IGNORE_ENDPOINTS_PATH env variable', () => {
        let filePaths;

        before(() => {
          filePaths = setupTestYamlFiles(__dirname);
        });

        after(() => {
          cleanupTestYamlFiles(filePaths);
        });

        it('should normalize YAML with "tracing" key', () => {
          process.env.INSTANA_IGNORE_ENDPOINTS_PATH = filePaths.tracingYamlPath;
          const config = coreConfig.normalize();
          expect(config.tracing.ignoreEndpoints).to.deep.equal({
            kafka: [{ methods: ['consume', 'publish'], endpoints: ['topic1', 'topic2'] }]
          });
        });

        it('should normalize YAML with "com.instana.tracing" key', () => {
          process.env.INSTANA_IGNORE_ENDPOINTS_PATH = filePaths.comInstanaTracingYamlPath;
          const config = coreConfig.normalize();
          expect(config.tracing.ignoreEndpoints).to.deep.equal({
            kafka: [{ methods: ['consume', 'publish'], endpoints: ['topic1', 'topic2'] }]
          });
        });

        it('should return an empty object for invalid YAML content', () => {
          process.env.INSTANA_IGNORE_ENDPOINTS_PATH = filePaths.invalidYamlPath;
          const config = coreConfig.normalize();
          expect(config.tracing.ignoreEndpoints).to.deep.equal({});
        });

        it('should return an empty object for YAML with missing root keys', () => {
          process.env.INSTANA_IGNORE_ENDPOINTS_PATH = filePaths.missingRootKeyYamlPath;
          const config = coreConfig.normalize();
          expect(config.tracing.ignoreEndpoints).to.deep.equal({});
        });
      });
    });

    describe('OTLP exporter configuration', () => {
      it('should use default OTLP configuration when neither env nor config is set', () => {
        const config = coreConfig.normalize({});
        expect(config.tracing.otlp).to.deep.equal({
          enabled: false,
          port: 4318,
          semConvVersion: '1.23'
        });
      });

      it('should enable OTLP exporter via config', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              otlp: {
                enabled: true,
                port: 7908
              }
            }
          }
        });
        expect(config.tracing.otlp).to.deep.equal({
          enabled: true,
          port: 4318,
          semConvVersion: '1.23'
        });
      });

      it('should disable OTLP exporter via config', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              otlp: {
                enabled: false
              }
            }
          }
        });
        expect(config.tracing.otlp).to.deep.equal({
          enabled: false,
          port: 4318,
          semConvVersion: '1.23'
        });
      });

      it('should normalize string true from config', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              otlp: {
                enabled: 'true'
              }
            }
          }
        });
        expect(config.tracing.otlp).to.deep.equal({
          enabled: true,
          port: 4318,
          semConvVersion: '1.23'
        });
      });

      it('should normalize string false from config', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              otlp: {
                enabled: 'false'
              }
            }
          }
        });
        expect(config.tracing.otlp).to.deep.equal({
          enabled: false,
          port: 4318,
          semConvVersion: '1.23'
        });
      });

      it('should normalize numeric string 1 from config', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              otlp: {
                enabled: '1'
              }
            }
          }
        });
        expect(config.tracing.otlp).to.deep.equal({
          enabled: true,
          port: 4318,
          semConvVersion: '1.23'
        });
      });

      it('should normalize numeric string 0 from config', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              otlp: {
                enabled: '0'
              }
            }
          }
        });
        expect(config.tracing.otlp).to.deep.equal({
          enabled: false,
          port: 4318,
          semConvVersion: '1.23'
        });
      });

      it('should give precedence to INSTANA_TRACING_OTLP_ENABLED env var set to true over config set to false', () => {
        process.env.INSTANA_TRACING_OTLP_ENABLED = 'true';
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              otlp: {
                enabled: false
              }
            }
          }
        });
        expect(config.tracing.otlp).to.deep.equal({
          enabled: true,
          port: 4318,
          semConvVersion: '1.23'
        });
      });

      it('should give precedence to INSTANA_TRACING_OTLP_ENABLED env var set to false over config set to true', () => {
        process.env.INSTANA_TRACING_OTLP_ENABLED = 'false';
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              otlp: {
                enabled: true
              }
            }
          }
        });
        expect(config.tracing.otlp).to.deep.equal({
          enabled: false,
          port: 4318,
          semConvVersion: '1.23'
        });
      });

      it('should normalize string 1 from env var', () => {
        process.env.INSTANA_TRACING_OTLP_ENABLED = '1';
        const config = coreConfig.normalize();
        expect(config.tracing.otlp).to.deep.equal({
          enabled: true,
          port: 4318,
          semConvVersion: '1.23'
        });
      });

      it('should normalize string 0 from env var', () => {
        process.env.INSTANA_TRACING_OTLP_ENABLED = '0';
        const config = coreConfig.normalize();
        expect(config.tracing.otlp).to.deep.equal({
          enabled: false,
          port: 4318,
          semConvVersion: '1.23'
        });
      });

      it('should fall back to config when INSTANA_TRACING_OTLP_ENABLED is invalid', () => {
        process.env.INSTANA_TRACING_OTLP_ENABLED = 'invalid';
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              otlp: {
                enabled: true
              }
            }
          }
        });
        expect(config.tracing.otlp).to.deep.equal({
          enabled: true,
          port: 4318,
          semConvVersion: '1.23'
        });
      });

      it('should fall back to default when both env and config are invalid', () => {
        process.env.INSTANA_TRACING_OTLP_ENABLED = 'invalid';
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              otlp: {
                enabled: 'invalid'
              }
            }
          }
        });
        expect(config.tracing.otlp).to.deep.equal({
          enabled: false,
          port: 4318,
          semConvVersion: '1.23'
        });
      });

      it('should use default when config tracing.otlp is undefined', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              otlp: undefined
            }
          }
        });
        expect(config.tracing.otlp).to.deep.equal({
          enabled: false,
          port: 4318,
          semConvVersion: '1.23'
        });
      });

      it('should use default when config tracing.otlp is null', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              otlp: null
            }
          }
        });
        expect(config.tracing.otlp).to.deep.equal({
          enabled: false,
          port: 4318,
          semConvVersion: '1.23'
        });
      });

      it('should use default when config tracing.otlp.enabled is undefined', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              otlp: {
                enabled: undefined
              }
            }
          }
        });
        expect(config.tracing.otlp).to.deep.equal({
          enabled: false,
          port: 4318,
          semConvVersion: '1.23'
        });
      });

      it('should use default when config tracing.otlp.enabled is null', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              otlp: {
                enabled: null
              }
            }
          }
        });
        expect(config.tracing.otlp).to.deep.equal({
          enabled: false,
          port: 4318,
          semConvVersion: '1.23'
        });
      });

      it('should ignore unsupported object values for config tracing.otlp.enabled', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              otlp: {
                enabled: {}
              }
            }
          }
        });
        expect(config.tracing.otlp).to.deep.equal({
          enabled: false,
          port: 4318,
          semConvVersion: '1.23'
        });
      });

      describe('endpoints and headers', () => {
        it('should read the options from in-code config', () => {
          const config = coreConfig.normalize({
            userConfig: {
              tracing: {
                otlp: {
                  endpoint: 'http://collector:4318',
                  traces: { endpoint: 'http://collector:4318/custom/traces' },
                  logs: { endpoint: 'http://collector:4318/custom/logs' },
                  headers: { 'api-key': 'secret' }
                }
              }
            }
          });
          expect(config.tracing.otlp).to.deep.equal({
            enabled: false,
            port: 4318,
            semConvVersion: '1.23',
            endpoint: 'http://collector:4318',
            traces: { endpoint: 'http://collector:4318/custom/traces' },
            logs: { endpoint: 'http://collector:4318/custom/logs' },
            headers: { 'api-key': 'secret' }
          });
        });

        it('should read only the traces endpoint', () => {
          process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT = 'http://collector:4318/custom/traces';
          const config = coreConfig.normalize();
          expect(config.tracing.otlp.traces).to.deep.equal({ endpoint: 'http://collector:4318/custom/traces' });
          expect(config.tracing.otlp).to.not.have.property('logs');
          expect(config.tracing.otlp).to.not.have.property('endpoint');
        });

        it('should read only the logs endpoint', () => {
          process.env.OTEL_EXPORTER_OTLP_LOGS_ENDPOINT = 'http://collector:4318/custom/logs';
          const config = coreConfig.normalize();
          expect(config.tracing.otlp.logs).to.deep.equal({ endpoint: 'http://collector:4318/custom/logs' });
          expect(config.tracing.otlp).to.not.have.property('traces');
        });

        it('should ignore an invalid signal endpoint from in-code config', () => {
          const config = coreConfig.normalize({
            userConfig: { tracing: { otlp: { traces: { endpoint: 'localhost:4318' } } } }
          });
          expect(config.tracing.otlp).to.not.have.property('traces');
        });

        it('should read the options from OTEL_EXPORTER_OTLP_* env vars', () => {
          process.env.OTEL_EXPORTER_OTLP_ENDPOINT = 'http://collector:4318';
          process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT = 'http://collector:4318/custom/traces';
          process.env.OTEL_EXPORTER_OTLP_LOGS_ENDPOINT = 'http://collector:4318/custom/logs';
          process.env.OTEL_EXPORTER_OTLP_HEADERS = 'api-key=secret123, x-tenant-id=tenant1';
          const config = coreConfig.normalize();
          expect(config.tracing.otlp).to.deep.equal({
            enabled: false,
            port: 4318,
            semConvVersion: '1.23',
            endpoint: 'http://collector:4318',
            traces: { endpoint: 'http://collector:4318/custom/traces' },
            logs: { endpoint: 'http://collector:4318/custom/logs' },
            headers: { 'api-key': 'secret123', 'x-tenant-id': 'tenant1' }
          });
        });

        it('should give precedence to env vars over in-code config', () => {
          process.env.OTEL_EXPORTER_OTLP_ENDPOINT = 'http://from-env:4318';
          const config = coreConfig.normalize({
            userConfig: { tracing: { otlp: { endpoint: 'http://from-code:4318' } } }
          });
          expect(config.tracing.otlp.endpoint).to.equal('http://from-env:4318');
        });

        it('should fall back to in-code config when the env var is invalid', () => {
          process.env.OTEL_EXPORTER_OTLP_ENDPOINT = 'not a url';
          const config = coreConfig.normalize({
            userConfig: { tracing: { otlp: { endpoint: 'http://from-code:4318' } } }
          });
          expect(config.tracing.otlp.endpoint).to.equal('http://from-code:4318');
        });

        it('should ignore invalid headers', () => {
          process.env.OTEL_EXPORTER_OTLP_HEADERS = 'invalid';
          const config = coreConfig.normalize();
          expect(config.tracing.otlp).to.not.have.property('headers');
        });

        it('should parse a single header such as x-instana-key from the env var', () => {
          process.env.OTEL_EXPORTER_OTLP_HEADERS = 'x-instana-key=abc123ZQpKrHxMXNcvInQ';
          const config = coreConfig.normalize();
          expect(config.tracing.otlp.headers).to.deep.equal({ 'x-instana-key': 'abc123ZQpKrHxMXNcvInQ' });
        });

        it('should keep "=" characters inside of header values', () => {
          process.env.OTEL_EXPORTER_OTLP_HEADERS = 'authorization=Basic dXNlcjpwYXNz==';
          const config = coreConfig.normalize();
          expect(config.tracing.otlp.headers).to.deep.equal({ authorization: 'Basic dXNlcjpwYXNz==' });
        });
      });
    });

    describe('preloadOpentelemetry', () => {
      it('preloadOpentelemetry should default to false', () => {
        const config = coreConfig.normalize({});
        expect(config.preloadOpentelemetry).to.be.false;
      });

      it('preloadOpentelemetry should accept true value', () => {
        const config = coreConfig.normalize({
          userConfig: {
            preloadOpentelemetry: true
          }
        });
        expect(config.preloadOpentelemetry).to.be.true;
      });

      it('preloadOpentelemetry should work with custom defaults', () => {
        const customDefaults = {
          preloadOpentelemetry: true,
          tracing: {
            forceTransmissionStartingAt: 25
          }
        };
        const config = coreConfig.normalize({ defaultsOverride: customDefaults });
        expect(config.preloadOpentelemetry).to.be.true;
        expect(config.tracing.forceTransmissionStartingAt).to.equal(25);
      });
    });

    describe('EOL events configuration', () => {
      it('should return false when INSTANA_TRACING_DISABLE_EOL_EVENTS is set to false', () => {
        const config = coreConfig.normalize();
        expect(config.tracing.disableEOLEvents).to.equal(false);
      });

      it('should return true when INSTANA_TRACING_DISABLE_EOL_EVENTS is set to true', () => {
        process.env.INSTANA_TRACING_DISABLE_EOL_EVENTS = 'true';
        const config = coreConfig.normalize();
        expect(config.tracing.disableEOLEvents).to.equal(true);
      });

      it('should return false when INSTANA_TRACING_DISABLE_EOL_EVENTS is set to false', () => {
        process.env.INSTANA_TRACING_DISABLE_EOL_EVENTS = 'false';
        const config = coreConfig.normalize();
        expect(config.tracing.disableEOLEvents).to.equal(false);
      });
      it('should return false when INSTANA_TRACING_DISABLE_EOL_EVENTS is set to any other value', () => {
        process.env.INSTANA_TRACING_DISABLE_EOL_EVENTS = 'test';
        const config = coreConfig.normalize();
        expect(config.tracing.disableEOLEvents).to.equal(false);
      });

      it('should use default (false) for disableEOLEvents when neither env nor config is set', () => {
        const config = coreConfig.normalize({});
        expect(config.tracing.disableEOLEvents).to.be.false;
      });

      it('should use config value when env is not set', () => {
        const config = coreConfig.normalize({ userConfig: { tracing: { disableEOLEvents: true } } });
        expect(config.tracing.disableEOLEvents).to.be.true;
      });

      it('should give precedence to INSTANA_TRACING_DISABLE_EOL_EVENTS env var set to true over config set to false', () => {
        process.env.INSTANA_TRACING_DISABLE_EOL_EVENTS = 'true';
        const config = coreConfig.normalize({ userConfig: { tracing: { disableEOLEvents: false } } });
        expect(config.tracing.disableEOLEvents).to.be.true;
      });

      it('should give precedence to INSTANA_TRACING_DISABLE_EOL_EVENTS env var set to false over config set to true', () => {
        process.env.INSTANA_TRACING_DISABLE_EOL_EVENTS = 'false';
        const config = coreConfig.normalize({ userConfig: { tracing: { disableEOLEvents: true } } });
        expect(config.tracing.disableEOLEvents).to.be.false;
      });
    });

    describe('sampling configuration', () => {
      it('should not set sampling configuration when config is not set', () => {
        const config = coreConfig.normalize({});
        expect(config.tracing.sampling).to.be.undefined;
      });

      it('should accept sampling configuration from in-code config', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              sampling: {
                type: 1,
                threshold: 234567892345,
                precision: 4
              }
            }
          }
        });
        expect(config.tracing.sampling).to.deep.equal({
          type: 1,
          threshold: '234567892345',
          precision: 4
        });
      });

      it('should fall back to defaults for invalid in-code sampling values', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              sampling: {
                type: 'negative-invalid',
                threshold: 'invalid',
                precision: 'invalid'
              }
            }
          }
        });
        expect(config.tracing.sampling).to.deep.equal({
          type: 1,
          threshold: '0',
          precision: 4
        });
      });

      it('should accept sampling rate from in-code config and calculate threshold with defaults type=1, precision=4', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              sampling: {
                rate: 50
              }
            }
          }
        });
        expect(config.tracing.sampling).to.deep.equal({
          rate: 50,
          type: 1,
          threshold: '36028797018963968',
          precision: 4
        });
      });

      it('should give precedence to rate over threshold when both are provided', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              sampling: {
                rate: 50,
                threshold: '12345',
                type: 1,
                precision: 14
              }
            }
          }
        });
        expect(config.tracing.sampling).to.deep.equal({
          rate: 50,
          type: 1,
          threshold: '36028797018963968',
          precision: 4
        });
      });

      it('should handle Mode 2 (rate only) without type or precision specified', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              sampling: {
                rate: 50
              }
            }
          }
        });
        expect(config.tracing.sampling).to.deep.equal({
          rate: 50,
          type: 1,
          threshold: '36028797018963968',
          precision: 4
        });
      });

      it('should reject the sampling configuration when rate is provided but invalid and no threshold is provided', () => {
        [0, 101, -1, 'abc', NaN, {}].forEach(rate => {
          const config = coreConfig.normalize({
            userConfig: {
              tracing: {
                sampling: {
                  rate
                }
              }
            }
          });
          expect(config.tracing.sampling, `rate=${String(rate)}`).to.be.undefined;
        });
      });

      it('should fall back to threshold mode when rate is invalid but threshold is provided', () => {
        [0, 101, -1, 'abc', NaN, {}].forEach(rate => {
          const config = coreConfig.normalize({
            userConfig: {
              tracing: {
                sampling: {
                  rate,
                  type: 1,
                  threshold: '36028797018963968',
                  precision: 14
                }
              }
            }
          });
          expect(config.tracing.sampling, `rate=${String(rate)}`).to.deep.equal({
            type: 1,
            threshold: '36028797018963968',
            precision: 14
          });
        });
      });

      it('should use threshold mode when rate is null or undefined', () => {
        [null, undefined].forEach(rate => {
          const config = coreConfig.normalize({
            userConfig: {
              tracing: {
                sampling: {
                  rate,
                  type: 1,
                  threshold: '36028797018963968',
                  precision: 14
                }
              }
            }
          });
          expect(config.tracing.sampling).to.deep.equal({
            type: 1,
            threshold: '36028797018963968',
            precision: 14
          });
        });
      });

      it('should accept 2^56 as the maximum threshold and reject larger values', () => {
        const normalize = threshold =>
          coreConfig.normalize({ userConfig: { tracing: { sampling: { threshold } } } }).tracing.sampling.threshold;

        expect(normalize('72057594037927936')).to.equal('72057594037927936');
        expect(normalize('72057594037927937')).to.equal('0');
        expect(normalize('99999999999999999999')).to.equal('0');
      });

      it('should keep a 56-bit threshold as a decimal string without losing precision', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              sampling: {
                threshold: '72057594037927935'
              }
            }
          }
        });
        expect(config.tracing.sampling.threshold).to.equal('72057594037927935');
      });

      it('should handle Mode 1 (threshold string representation of long integer with type and precision)', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: {
              sampling: {
                type: 1,
                threshold: '36028797018963968',
                precision: 14
              }
            }
          }
        });
        expect(config.tracing.sampling).to.deep.equal({
          type: 1,
          threshold: '36028797018963968',
          precision: 14
        });
      });
    });
  });

  describe('finalConfigBase parameter', () => {
    it('should always preserve finalConfigBase', () => {
      const finalConfigBase = {
        agentHost: '192.168.1.100',
        agentPort: 3000,
        agentRequestTimeout: 10000
      };
      const config = coreConfig.normalize({ finalConfigBase });
      expect(config.agentHost).to.equal('192.168.1.100');
      expect(config.agentPort).to.equal(3000);
      expect(config.agentRequestTimeout).to.equal(10000);
    });

    it('should merge finalConfigBase with userConfig', () => {
      const finalConfigBase = {
        agentHost: '192.168.1.100',
        agentPort: 3000,
        agentRequestTimeout: 5000
      };
      const userConfig = {
        serviceName: 'my-app',
        tracing: {
          enabled: true
        }
      };
      const config = coreConfig.normalize({ userConfig, finalConfigBase });
      expect(config.agentHost).to.equal('192.168.1.100');
      expect(config.agentPort).to.equal(3000);
      expect(config.agentRequestTimeout).to.equal(5000);
      expect(config.serviceName).to.equal('my-app');
      expect(config.tracing.enabled).to.be.true;
    });

    it('should work with empty finalConfigBase', () => {
      const config = coreConfig.normalize({ finalConfigBase: {} });
      expect(config.serviceName).to.be.null;
      expect(config.tracing.enabled).to.be.true;
    });

    it('should work without finalConfigBase parameter', () => {
      const config = coreConfig.normalize({ userConfig: { serviceName: 'test' } });
      expect(config.serviceName).to.equal('test');
    });
  });

  describe('config.update', () => {
    const { CONFIG_SOURCES } = require('../../src/util/constants');

    it('should update config from external source when not previously set', () => {
      const config = coreConfig.normalize({});

      coreConfig.update({
        externalConfig: {
          serviceName: 'agent-service'
        },
        source: CONFIG_SOURCES.AGENT
      });

      expect(config.serviceName).to.equal('agent-service');
    });

    it('should not update config from external source when ENV var is set', () => {
      process.env.INSTANA_SERVICE_NAME = 'env-service';
      const config = coreConfig.normalize({});
      expect(config.serviceName).to.equal('env-service');

      coreConfig.update({
        externalConfig: {
          serviceName: 'agent-service'
        },
        source: CONFIG_SOURCES.AGENT
      });

      expect(config.serviceName).to.equal('env-service');
    });

    it('should not update config from external source when in-code config is set', () => {
      const config = coreConfig.normalize({
        userConfig: {
          serviceName: 'code-service'
        }
      });
      expect(config.serviceName).to.equal('code-service');

      coreConfig.update({
        externalConfig: {
          serviceName: 'agent-service'
        },
        source: CONFIG_SOURCES.AGENT
      });

      expect(config.serviceName).to.equal('code-service');
    });

    it('should update multiple config values from external source', () => {
      const config = coreConfig.normalize();

      coreConfig.update({
        externalConfig: {
          serviceName: 'agent-service',
          'metrics.transmissionDelay': 2000
        },
        source: CONFIG_SOURCES.AGENT
      });

      expect(config.serviceName).to.equal('agent-service');
      expect(config['metrics.transmissionDelay']).to.equal(2000);
    });

    it('should handle empty external config', () => {
      const config = coreConfig.normalize();
      const originalServiceName = config.serviceName;

      coreConfig.update({ externalConfig: {}, source: CONFIG_SOURCES.AGENT });

      expect(config.serviceName).to.equal(originalServiceName);
    });

    it('should handle null external config', () => {
      const config = coreConfig.normalize();
      const originalServiceName = config.serviceName;

      coreConfig.update({ externalConfig: null, source: CONFIG_SOURCES.AGENT });

      expect(config.serviceName).to.equal(originalServiceName);
    });

    it('should update external config over default values', () => {
      const config = coreConfig.normalize();

      expect(config.serviceName).to.be.null;

      coreConfig.update({
        externalConfig: {
          serviceName: 'agent-service'
        },
        source: CONFIG_SOURCES.AGENT
      });

      expect(config.serviceName).to.equal('agent-service');
    });

    it('should respect precedence: ENV > IN_CODE > AGENT > DEFAULT', () => {
      process.env.INSTANA_SERVICE_NAME = 'env-service';

      const config = coreConfig.normalize({
        userConfig: {
          packageJsonPath: '/custom/path'
        }
      });

      expect(config.serviceName).to.equal('env-service');
      expect(config.packageJsonPath).to.equal('/custom/path');

      coreConfig.update({
        externalConfig: {
          serviceName: 'agent-service',
          packageJsonPath: '/agent/path',
          preloadOpentelemetry: true
        },
        source: CONFIG_SOURCES.AGENT
      });

      expect(config.serviceName).to.equal('env-service');

      expect(config.packageJsonPath).to.equal('/custom/path');

      expect(config.preloadOpentelemetry).to.be.true;
    });

    it('should preserve existing tracing config when external source updates tracing partially', () => {
      const config = coreConfig.normalize();

      expect(config.tracing.kafka.traceCorrelation).to.be.true;
      expect(config.tracing.http.extraHttpHeadersToCapture).to.deep.equal([]);

      coreConfig.update({
        externalConfig: {
          tracing: {
            http: {
              extraHttpHeadersToCapture: ['x-instana-test']
            }
          }
        },
        source: CONFIG_SOURCES.AGENT
      });

      expect(config.tracing.http.extraHttpHeadersToCapture).to.deep.equal(['x-instana-test']);
      expect(config.tracing.kafka).to.deep.equal({
        traceCorrelation: true
      });
      expect(config.tracing.kafka.traceCorrelation).to.be.true;
      expect(config.tracing.enabled).to.be.true;
      expect(config.tracing.spanBatchingEnabled).to.be.false;
    });

    it('should handle external source updating tracing.disable configuration', () => {
      const config = coreConfig.normalize({
        userConfig: {
          tracing: {
            disable: {
              'http-client': true
            }
          }
        }
      });

      expect(config.tracing.disable).to.deep.equal({
        'http-client': true
      });

      coreConfig.update({
        externalConfig: {
          tracing: {
            disable: {
              'http-server': true,
              mongodb: true
            }
          }
        },
        source: CONFIG_SOURCES.AGENT
      });

      expect(config.tracing.disable).to.deep.equal({
        'http-client': true
      });
    });

    it('should handle external source updating tracing.http.extraHttpHeadersToCapture', () => {
      const config = coreConfig.normalize({
        userConfig: {
          tracing: {
            http: {
              extraHttpHeadersToCapture: ['x-custom-header']
            }
          }
        }
      });

      expect(config.tracing.http.extraHttpHeadersToCapture).to.deep.equal(['x-custom-header']);

      coreConfig.update({
        externalConfig: {
          tracing: {
            http: {
              extraHttpHeadersToCapture: ['x-agent-header', 'x-trace-id']
            }
          }
        },
        source: CONFIG_SOURCES.AGENT
      });

      expect(config.tracing.http.extraHttpHeadersToCapture).to.deep.equal(['x-custom-header']);
    });

    it('should handle external source updating secrets configuration', () => {
      const config = coreConfig.normalize({
        userConfig: {
          secrets: {
            matcherMode: 'contains-ignore-case',
            keywords: ['password', 'secret']
          }
        }
      });

      expect(config.secrets.matcherMode).to.equal('contains-ignore-case');
      expect(config.secrets.keywords).to.deep.equal(['password', 'secret']);

      coreConfig.update({
        externalConfig: {
          secrets: {
            keywords: ['token', 'apikey', 'auth']
          }
        },
        source: CONFIG_SOURCES.AGENT
      });

      expect(config.secrets.matcherMode).to.equal('contains-ignore-case');
      expect(config.secrets.keywords).to.deep.equal(['password', 'secret']);
    });

    it('should ignore external source updating tracing.ignoreEndpoints configuration when already set', () => {
      const config = coreConfig.normalize({
        userConfig: {
          tracing: {
            ignoreEndpoints: {
              redis: ['get', 'set']
            }
          }
        }
      });

      expect(config.tracing.ignoreEndpoints).to.deep.equal({
        redis: [{ methods: ['get', 'set'] }]
      });

      coreConfig.update({
        externalConfig: {
          tracing: {
            ignoreEndpoints: {
              dynamodb: [{ methods: ['query'] }],
              mongodb: [{ methods: ['find'] }]
            }
          }
        },
        source: CONFIG_SOURCES.AGENT
      });

      expect(config.tracing.ignoreEndpoints).to.deep.equal({
        redis: [{ methods: ['get', 'set'] }]
      });
    });

    it('should use external config value dor tracing.ignoreEndpoints configuration when not set', () => {
      const config = coreConfig.normalize({
        userConfig: {
          tracing: {}
        }
      });

      coreConfig.update({
        externalConfig: {
          tracing: {
            ignoreEndpoints: {
              dynamodb: [{ methods: ['query'] }],
              mongodb: [{ methods: ['find'] }]
            }
          }
        },
        source: CONFIG_SOURCES.AGENT
      });

      expect(config.tracing.ignoreEndpoints).to.deep.equal({
        dynamodb: [{ methods: ['query'] }],
        mongodb: [{ methods: ['find'] }]
      });
    });

    it('should handle external source updating stackTrace configuration when not set in-code', () => {
      const config = coreConfig.normalize();

      expect(config.tracing.stackTrace).to.equal('all');
      expect(config.tracing.stackTraceLength).to.equal(10);

      coreConfig.update({
        externalConfig: {
          tracing: {
            stackTrace: 'on-error',
            stackTraceLength: 15
          }
        },
        source: CONFIG_SOURCES.AGENT
      });

      expect(config.tracing.stackTrace).to.equal('on-error');
      expect(config.tracing.stackTraceLength).to.equal(15);
    });

    it('should not override in-code config with external config when in-code has higher priority', () => {
      const config = coreConfig.normalize({
        userConfig: {
          tracing: {
            enabled: false,
            stackTrace: 'never'
          }
        }
      });

      expect(config.tracing.enabled).to.be.false;
      expect(config.tracing.stackTrace).to.equal('all');

      coreConfig.update({
        externalConfig: {
          tracing: {
            enabled: true,
            stackTrace: 'all'
          }
        },
        source: CONFIG_SOURCES.AGENT
      });

      expect(config.tracing.enabled).to.be.false;
      expect(config.tracing.stackTrace).to.equal('all');
    });

    it('should handle complex nested config updates from external source', () => {
      const config = coreConfig.normalize({
        userConfig: {
          tracing: {
            http: {
              extraHttpHeadersToCapture: ['x-custom']
            },
            kafka: {
              traceCorrelation: false
            }
          }
        }
      });

      expect(config.tracing.http.extraHttpHeadersToCapture).to.deep.equal(['x-custom']);
      expect(config.tracing.kafka.traceCorrelation).to.be.false;

      coreConfig.update({
        externalConfig: {
          tracing: {
            http: {
              extraHttpHeadersToCapture: ['x-agent-header']
            },
            stackTrace: 'on-error',
            stackTraceLength: 25,
            disable: {
              redis: true
            }
          }
        },
        source: CONFIG_SOURCES.AGENT
      });

      expect(config.tracing.http.extraHttpHeadersToCapture).to.deep.equal(['x-custom']);
      expect(config.tracing.stackTrace).to.equal('on-error');
      expect(config.tracing.stackTraceLength).to.equal(25);
      expect(config.tracing.disable.redis).to.be.true;

      expect(config.tracing.kafka.traceCorrelation).to.be.false;
    });

    it('should handle external source disabling tracing when not set in-code', () => {
      const config = coreConfig.normalize();

      expect(config.tracing.enabled).to.be.true;

      coreConfig.update({
        externalConfig: {
          tracing: {
            enabled: false
          }
        },
        source: CONFIG_SOURCES.AGENT
      });

      expect(config.tracing.enabled).to.be.false;
    });

    it('should handle external source updating tracing.ignoreEndpointsDisableSuppression', () => {
      const config = coreConfig.normalize();

      expect(config.tracing.ignoreEndpointsDisableSuppression).to.be.false;

      coreConfig.update({
        externalConfig: {
          tracing: {
            ignoreEndpointsDisableSuppression: true
          }
        },
        source: CONFIG_SOURCES.AGENT
      });

      expect(config.tracing.ignoreEndpointsDisableSuppression).to.be.true;
    });

    it('should preserve existing tracing.ignoreEndpoints when external source updates disableSuppression', () => {
      const config = coreConfig.normalize({
        userConfig: {
          tracing: {
            ignoreEndpoints: {
              redis: ['get'],
              mongodb: ['find']
            }
          }
        }
      });

      expect(config.tracing.ignoreEndpoints.redis).to.deep.equal([{ methods: ['get'] }]);
      expect(config.tracing.ignoreEndpoints.mongodb).to.deep.equal([{ methods: ['find'] }]);

      coreConfig.update({
        externalConfig: {
          tracing: {
            ignoreEndpointsDisableSuppression: true
          }
        },
        source: CONFIG_SOURCES.AGENT
      });

      expect(config.tracing.ignoreEndpoints.redis).to.deep.equal([{ methods: ['get'] }]);
      expect(config.tracing.ignoreEndpoints.mongodb).to.deep.equal([{ methods: ['find'] }]);
      expect(config.tracing.ignoreEndpointsDisableSuppression).to.be.true;
    });

    describe('metrics.transmissionDelay from agent pollRate', () => {
      it('should apply agent pollRate (seconds) as metrics.transmissionDelay (ms)', () => {
        const config = coreConfig.normalize({});

        coreConfig.update({
          externalConfig: { metrics: { transmissionDelay: 5000 } },
          source: CONFIG_SOURCES.AGENT
        });

        expect(config.metrics.transmissionDelay).to.equal(5000);
      });

      it('should apply agent pollRate of 1s (1000ms)', () => {
        const config = coreConfig.normalize({});
        coreConfig.update({ externalConfig: { metrics: { transmissionDelay: 1000 } }, source: CONFIG_SOURCES.AGENT });
        expect(config.metrics.transmissionDelay).to.equal(1000);
      });

      it('should apply agent pollRate of 10s (10000ms)', () => {
        const config = coreConfig.normalize({});
        coreConfig.update({ externalConfig: { metrics: { transmissionDelay: 10000 } }, source: CONFIG_SOURCES.AGENT });
        expect(config.metrics.transmissionDelay).to.equal(10000);
      });

      it('should apply agent pollRate of 60s (60000ms)', () => {
        const config = coreConfig.normalize({});
        coreConfig.update({ externalConfig: { metrics: { transmissionDelay: 60000 } }, source: CONFIG_SOURCES.AGENT });
        expect(config.metrics.transmissionDelay).to.equal(60000);
      });

      it('should not override metrics.transmissionDelay when INSTANA_METRICS_TRANSMISSION_DELAY env var is set', () => {
        process.env.INSTANA_METRICS_TRANSMISSION_DELAY = '5000';
        const config = coreConfig.normalize({});

        expect(config.metrics.transmissionDelay).to.equal(5000);

        coreConfig.update({
          externalConfig: { metrics: { transmissionDelay: 10000 } },
          source: CONFIG_SOURCES.AGENT
        });

        // env var wins — agent value must be ignored
        expect(config.metrics.transmissionDelay).to.equal(5000);
      });

      it('should not override metrics.transmissionDelay when set in-code', () => {
        const config = coreConfig.normalize({
          userConfig: { metrics: { transmissionDelay: 20000 } }
        });

        expect(config.metrics.transmissionDelay).to.equal(20000);

        coreConfig.update({
          externalConfig: { metrics: { transmissionDelay: 1000 } },
          source: CONFIG_SOURCES.AGENT
        });

        // in-code value wins — agent value must be ignored
        expect(config.metrics.transmissionDelay).to.equal(20000);
      });

      it('should use the default when agent sends no pollRate', () => {
        const config = coreConfig.normalize({});

        coreConfig.update({
          externalConfig: {},
          source: CONFIG_SOURCES.AGENT
        });

        expect(config.metrics.transmissionDelay).to.equal(1000);
      });

      it('should respect precedence: ENV > IN_CODE > AGENT for metrics.transmissionDelay', () => {
        process.env.INSTANA_METRICS_TRANSMISSION_DELAY = '60000';

        const config = coreConfig.normalize({
          userConfig: { metrics: { transmissionDelay: 20000 } }
        });

        // ENV beats in-code
        expect(config.metrics.transmissionDelay).to.equal(60000);

        coreConfig.update({
          externalConfig: { metrics: { transmissionDelay: 1000 } },
          source: CONFIG_SOURCES.AGENT
        });

        // ENV still wins over agent
        expect(config.metrics.transmissionDelay).to.equal(60000);
      });

      it('should not override metrics.transmissionDelay when INSTANA_METRICS_POLL_RATE env var is set', () => {
        process.env.INSTANA_METRICS_POLL_RATE = '5';
        const config = coreConfig.normalize({});

        // 5s = 5000ms
        expect(config.metrics.transmissionDelay).to.equal(5000);

        coreConfig.update({
          externalConfig: { metrics: { transmissionDelay: 10000 } },
          source: CONFIG_SOURCES.AGENT
        });

        // env var wins — agent value must be ignored
        expect(config.metrics.transmissionDelay).to.equal(5000);
      });

      it('should respect precedence: INSTANA_METRICS_POLL_RATE > IN_CODE > AGENT', () => {
        process.env.INSTANA_METRICS_POLL_RATE = '60';

        const config = coreConfig.normalize({
          userConfig: { metrics: { pollRate: 20, transmissionDelay: 5000 } }
        });

        // INSTANA_METRICS_POLL_RATE (60s = 60000ms) beats in-code pollRate
        expect(config.metrics.transmissionDelay).to.equal(60000);

        coreConfig.update({
          externalConfig: { metrics: { transmissionDelay: 1000 } },
          source: CONFIG_SOURCES.AGENT
        });

        // INSTANA_METRICS_POLL_RATE still wins over agent
        expect(config.metrics.transmissionDelay).to.equal(60000);
      });

      it('should not override metrics.transmissionDelay when metrics.pollRate is set in-code', () => {
        const config = coreConfig.normalize({
          userConfig: { metrics: { pollRate: 20 } }
        });

        // 20s = 20000ms
        expect(config.metrics.transmissionDelay).to.equal(20000);

        coreConfig.update({
          externalConfig: { metrics: { transmissionDelay: 1000 } },
          source: CONFIG_SOURCES.AGENT
        });

        // in-code pollRate wins — agent value must be ignored
        expect(config.metrics.transmissionDelay).to.equal(20000);
      });
    });
  });

  describe('dbBindVariables configuration', () => {
    const { CONFIG_SOURCES } = require('../../src/util/constants');

    afterEach(() => {
      delete process.env.INSTANA_TRACING_DB_BIND_VARIABLES_DISABLE;
      delete process.env.INSTANA_TRACING_DB_BIND_VARIABLES_ALLOWED_COLUMNS;
    });

    it('should default to disable=true, allowedColumns=[]', () => {
      const config = coreConfig.normalize();
      expect(config.tracing.dbBindVariables).to.deep.equal({ disable: true, allowedColumns: [] });
    });

    it('should use default when neither env nor in-code nor agent config is set', () => {
      const config = coreConfig.normalize({});
      expect(config.tracing.dbBindVariables).to.deep.equal({ disable: true, allowedColumns: [] });
    });

    describe('in-code config', () => {
      it('should apply in-code config when only in-code is set', () => {
        const config = coreConfig.normalize({
          userConfig: { tracing: { dbBindVariables: { disable: false, allowedColumns: ['order_id'] } } }
        });
        expect(config.tracing.dbBindVariables).to.deep.equal({ disable: false, allowedColumns: ['order_id'] });
      });

      it('in-code config should take precedence over agent config', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: { dbBindVariables: { disable: false, allowedColumns: ['incode_col'] } }
          }
        });

        coreConfig.update({
          externalConfig: { tracing: { dbBindVariables: { disable: true, allowedColumns: ['agent_col'] } } },
          source: CONFIG_SOURCES.AGENT
        });

        expect(config.tracing.dbBindVariables).to.deep.equal({ disable: false, allowedColumns: ['incode_col'] });
      });
    });

    describe('env var config', () => {
      it('should apply env var config when only env vars are set', () => {
        process.env.INSTANA_TRACING_DB_BIND_VARIABLES_DISABLE = 'false';
        process.env.INSTANA_TRACING_DB_BIND_VARIABLES_ALLOWED_COLUMNS = 'order_id';
        const config = coreConfig.normalize();
        expect(config.tracing.dbBindVariables).to.deep.equal({ disable: false, allowedColumns: ['order_id'] });
      });

      it('env var should take precedence over in-code config', () => {
        process.env.INSTANA_TRACING_DB_BIND_VARIABLES_DISABLE = 'true';
        process.env.INSTANA_TRACING_DB_BIND_VARIABLES_ALLOWED_COLUMNS = 'env_col';
        const config = coreConfig.normalize({
          userConfig: { tracing: { dbBindVariables: { disable: false, allowedColumns: ['incode_col'] } } }
        });
        expect(config.tracing.dbBindVariables).to.deep.equal({ disable: true, allowedColumns: ['env_col'] });
      });

      it('should keep disable=true when env var value is invalid', () => {
        process.env.INSTANA_TRACING_DB_BIND_VARIABLES_DISABLE = 'invalid';
        process.env.INSTANA_TRACING_DB_BIND_VARIABLES_ALLOWED_COLUMNS = 'order_id';
        const config = coreConfig.normalize();
        expect(config.tracing.dbBindVariables.disable).to.equal(true);
      });
    });

    describe('agent config', () => {
      it('should apply agent config when only agent config is set', () => {
        const config = coreConfig.normalize({});

        coreConfig.update({
          externalConfig: { tracing: { dbBindVariables: { disable: false, allowedColumns: ['agent_col'] } } },
          source: CONFIG_SOURCES.AGENT
        });

        expect(config.tracing.dbBindVariables).to.deep.equal({ disable: false, allowedColumns: ['agent_col'] });
      });

      it('env var should take precedence over agent config', () => {
        process.env.INSTANA_TRACING_DB_BIND_VARIABLES_DISABLE = 'true';
        process.env.INSTANA_TRACING_DB_BIND_VARIABLES_ALLOWED_COLUMNS = 'env_col';
        const config = coreConfig.normalize({});

        coreConfig.update({
          externalConfig: { tracing: { dbBindVariables: { disable: false, allowedColumns: ['agent_col'] } } },
          source: CONFIG_SOURCES.AGENT
        });

        expect(config.tracing.dbBindVariables).to.deep.equal({ disable: true, allowedColumns: ['env_col'] });
      });
    });
  });

  describe('disableServerTiming configuration', () => {
    const { CONFIG_SOURCES } = require('../../src/util/constants');

    afterEach(() => {
      delete process.env.INSTANA_TRACING_DISABLE_SERVER_TIMING;
    });

    describe('in-code config', () => {
      it('should apply in-code config when only in-code is set', () => {
        const config = coreConfig.normalize({
          userConfig: { tracing: { disableServerTiming: true } }
        });
        expect(config.tracing.disableServerTiming).to.be.true;
      });

      it('in-code config set to false should result in false when no env or agent config', () => {
        const config = coreConfig.normalize({
          userConfig: { tracing: { disableServerTiming: false } }
        });
        expect(config.tracing.disableServerTiming).to.be.false;
      });

      it('in-code config should take precedence over agent config', () => {
        const config = coreConfig.normalize({
          userConfig: { tracing: { disableServerTiming: false } }
        });

        coreConfig.update({
          externalConfig: { tracing: { disableServerTiming: true } },
          source: CONFIG_SOURCES.AGENT
        });

        expect(config.tracing.disableServerTiming).to.be.false;
      });
    });

    describe('env var config', () => {
      it('env var set to true should take precedence over agent config', () => {
        process.env.INSTANA_TRACING_DISABLE_SERVER_TIMING = 'true';
        const config = coreConfig.normalize({});

        coreConfig.update({
          externalConfig: { tracing: { disableServerTiming: false } },
          source: CONFIG_SOURCES.AGENT
        });

        expect(config.tracing.disableServerTiming).to.be.true;
      });

      it('env var set to false should take precedence over agent config set to true', () => {
        process.env.INSTANA_TRACING_DISABLE_SERVER_TIMING = 'false';
        const config = coreConfig.normalize({});

        coreConfig.update({
          externalConfig: { tracing: { disableServerTiming: true } },
          source: CONFIG_SOURCES.AGENT
        });

        expect(config.tracing.disableServerTiming).to.be.false;
      });

      it('env var set to true should take precedence over in-code config set to false', () => {
        process.env.INSTANA_TRACING_DISABLE_SERVER_TIMING = 'true';
        const config = coreConfig.normalize({
          userConfig: { tracing: { disableServerTiming: false } }
        });
        expect(config.tracing.disableServerTiming).to.be.true;
      });
    });

    describe('OTLP agent config', () => {
      const agentOtlpConfig = {
        tracing: {
          otlp: {
            enabled: true,
            endpoint: 'http://otel-collector:4318',
            headers: { 'api-key': 'secret123', 'x-tenant-id': 'tenant1' },
            traces: { endpoint: 'http://instana-agent:4318/v1/traces' },
            logs: { endpoint: 'http://instana-agent:4318/v1/logs' }
          }
        }
      };

      it('should apply the OTLP config from the agent when nothing else is configured', () => {
        const config = coreConfig.normalize({});

        coreConfig.update({ externalConfig: agentOtlpConfig, source: CONFIG_SOURCES.AGENT });

        expect(config.tracing.otlp).to.deep.equal({
          enabled: true,
          port: 4318,
          semConvVersion: '1.23',
          endpoint: 'http://otel-collector:4318',
          headers: { 'api-key': 'secret123', 'x-tenant-id': 'tenant1' },
          traces: { endpoint: 'http://instana-agent:4318/v1/traces' },
          logs: { endpoint: 'http://instana-agent:4318/v1/logs' }
        });
      });

      it('in-code config should take precedence over the agent config, per attribute', () => {
        const config = coreConfig.normalize({
          userConfig: {
            tracing: { otlp: { endpoint: 'http://from-code:4318', traces: { endpoint: 'http://from-code:4318/t' } } }
          }
        });

        coreConfig.update({ externalConfig: agentOtlpConfig, source: CONFIG_SOURCES.AGENT });

        expect(config.tracing.otlp.endpoint).to.equal('http://from-code:4318');
        expect(config.tracing.otlp.traces.endpoint).to.equal('http://from-code:4318/t');
        expect(config.tracing.otlp.logs.endpoint).to.equal('http://instana-agent:4318/v1/logs');
        expect(config.tracing.otlp.enabled).to.be.true;
      });

      it('env vars should take precedence over the agent config', () => {
        process.env.OTEL_EXPORTER_OTLP_ENDPOINT = 'http://from-env:4318';
        process.env.OTEL_EXPORTER_OTLP_HEADERS = 'x-instana-key=from-env';
        process.env.INSTANA_TRACING_OTLP_ENABLED = 'false';
        const config = coreConfig.normalize({});

        coreConfig.update({ externalConfig: agentOtlpConfig, source: CONFIG_SOURCES.AGENT });

        expect(config.tracing.otlp.enabled).to.be.false;
        expect(config.tracing.otlp.endpoint).to.equal('http://from-env:4318');
        expect(config.tracing.otlp.headers).to.deep.equal({ 'x-instana-key': 'from-env' });
      });

      it('should not log the header values', () => {
        const messages = [];
        const originalDebug = fakeLogger.debug;
        fakeLogger.debug = msg => messages.push(msg);

        try {
          coreConfig.normalize({});
          coreConfig.update({ externalConfig: agentOtlpConfig, source: CONFIG_SOURCES.AGENT });
        } finally {
          fakeLogger.debug = originalDebug;
        }

        expect(messages.join('\n')).to.not.include('secret123');
        expect(messages.join('\n')).to.not.include('tenant1');
      });

      it('should redact the value of each header path and still log the config path', () => {
        const messages = [];
        const originalDebug = fakeLogger.debug;
        fakeLogger.debug = msg => messages.push(msg);

        try {
          coreConfig.normalize({});
          coreConfig.update({ externalConfig: agentOtlpConfig, source: CONFIG_SOURCES.AGENT });
        } finally {
          fakeLogger.debug = originalDebug;
        }

        expect(messages).to.include(
          '[config] config.tracing.otlp.headers.api-key <- agent:config.tracing.otlp.headers.api-key = "<redacted>"'
        );
        expect(messages).to.include(
          '[config] config.tracing.otlp.headers.x-tenant-id <- agent:config.tracing.otlp.headers.x-tenant-id = "<redacted>"'
        );
      });

      it('should not redact non-sensitive values', () => {
        const messages = [];
        const originalDebug = fakeLogger.debug;
        fakeLogger.debug = msg => messages.push(msg);

        try {
          coreConfig.normalize({});
          coreConfig.update({ externalConfig: agentOtlpConfig, source: CONFIG_SOURCES.AGENT });
        } finally {
          fakeLogger.debug = originalDebug;
        }

        expect(messages.join('\n')).to.include('http://otel-collector:4318');
      });
    });

    describe('agent config', () => {
      it('should apply agent config (true) when neither env nor in-code config is set', () => {
        const config = coreConfig.normalize({});

        coreConfig.update({
          externalConfig: { tracing: { disableServerTiming: true } },
          source: CONFIG_SOURCES.AGENT
        });

        expect(config.tracing.disableServerTiming).to.be.true;
      });

      it('should apply agent config (false) when neither env nor in-code config is set', () => {
        const config = coreConfig.normalize({});

        coreConfig.update({
          externalConfig: { tracing: { disableServerTiming: false } },
          source: CONFIG_SOURCES.AGENT
        });

        expect(config.tracing.disableServerTiming).to.be.false;
      });

      it('agent config should not override in-code config', () => {
        const config = coreConfig.normalize({
          userConfig: { tracing: { disableServerTiming: true } }
        });

        coreConfig.update({
          externalConfig: { tracing: { disableServerTiming: false } },
          source: CONFIG_SOURCES.AGENT
        });

        expect(config.tracing.disableServerTiming).to.be.true;
      });

      it('agent config should not override env var', () => {
        process.env.INSTANA_TRACING_DISABLE_SERVER_TIMING = 'true';
        const config = coreConfig.normalize({});

        coreConfig.update({
          externalConfig: { tracing: { disableServerTiming: false } },
          source: CONFIG_SOURCES.AGENT
        });

        expect(config.tracing.disableServerTiming).to.be.true;
      });
    });
  });

  function checkDefaults(config) {
    expect(config).to.be.an('object');

    expect(config.serviceName).to.not.exist;
    expect(config.packageJsonPath).to.not.exist;

    expect(config.metrics).to.be.an('object');
    expect(config.metrics.transmissionDelay).to.equal(1000);
    expect(config.metrics.timeBetweenHealthcheckCalls).to.equal(3000);

    expect(config.tracing).to.be.an('object');
    expect(config.tracing.enabled).to.be.true;
    expect(config.tracing.automaticTracingEnabled).to.be.true;
    expect(config.tracing.activateImmediately).to.be.false;
    expect(config.tracing.transmissionDelay).to.equal(1000);
    expect(config.tracing.forceTransmissionStartingAt).to.equal(500);
    expect(config.tracing.maxBufferedSpans).to.equal(1000);
    expect(config.tracing.disable).to.deep.equal({});
    expect(config.tracing.http).to.be.an('object');
    expect(config.tracing.http.extraHttpHeadersToCapture).to.be.empty;
    expect(config.tracing.http.extraHttpHeadersToCapture).to.be.an('array');
    expect(config.tracing.http.extraHttpHeadersToCapture).to.be.empty;
    expect(config.tracing.http.extraHttpHeadersToCapture).to.be.empty;
    expect(config.tracing.http.exit).to.be.an('object');
    expect(config.tracing.http.exit.classifyAll4xxAsErrors).to.equal(false);
    expect(config.tracing.http.exit.classifyAsErrors).to.deep.equal([]);
    expect(config.tracing.stackTrace).to.equal('all');
    expect(config.tracing.stackTraceLength).to.equal(10);
    expect(config.tracing.spanBatchingEnabled).to.be.false;
    expect(config.tracing.disableW3cCorrelation).to.be.false;
    expect(config.tracing.disableW3cPropagation).to.be.false;
    expect(config.tracing.kafka.traceCorrelation).to.be.true;
    expect(config.tracing.useOpentelemetry).to.equal(true);
    expect(config.tracing.allowRootExitSpan).to.equal(false);
    expect(config.tracing.disableServerTiming).to.be.false;
    expect(config.tracing.dbBindVariables).to.deep.equal({ disable: true, allowedColumns: [] });
    expect(config.tracing.sampling).to.be.undefined;

    expect(config.tracing.otlp).to.deep.equal({
      enabled: false,
      port: 4318,
      semConvVersion: '1.23'
    });
    expect(config.preloadOpentelemetry).to.equal(false);

    expect(config.secrets).to.be.an('object');
    expect(config.secrets.matcherMode).to.equal('contains-ignore-case');
    expect(config.secrets.keywords).to.deep.equal(['key', 'pass', 'secret']);
  }

  function setupTestYamlFiles(dirname) {
    const tracingYamlPath = path.resolve(dirname, 'tracing.yaml');
    const comInstanaTracingYamlPath = path.resolve(dirname, 'comInstanaTracing.yaml');
    const invalidYamlPath = path.resolve(dirname, 'invalid.yaml');
    const missingRootKeyYamlPath = path.resolve(dirname, 'missingRootKey.yaml');

    [tracingYamlPath, comInstanaTracingYamlPath, invalidYamlPath, missingRootKeyYamlPath].forEach(filePath => {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    });

    fs.writeFileSync(
      tracingYamlPath,
      `tracing:
      ignore-endpoints:
        kafka:
          - methods: ["consume","publish"]
            endpoints: ["topic1","topic2"]`
    );

    fs.writeFileSync(
      comInstanaTracingYamlPath,
      `com.instana.tracing:
      ignore-endpoints:
        kafka:
          - methods: ["consume","publish"]
            endpoints: ["topic1","topic2"]`
    );

    fs.writeFileSync(invalidYamlPath, 'mytest.json');
    fs.writeFileSync(missingRootKeyYamlPath, 'instana: test');

    return {
      tracingYamlPath,
      comInstanaTracingYamlPath,
      invalidYamlPath,
      missingRootKeyYamlPath
    };
  }

  function cleanupTestYamlFiles(filePaths) {
    Object.values(filePaths).forEach(filePath => {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    });
  }

  describe('log level capture configuration (INSTANA_TRACING_CAPTURE_LOG_LEVEL)', () => {
    it('should default to warn when not set', () => {
      const config = coreConfig.normalize();
      expect(config.tracing.captureLogLevel).to.equal('warn');
    });

    it('should accept warn from env var', () => {
      process.env.INSTANA_TRACING_CAPTURE_LOG_LEVEL = 'warn';
      const config = coreConfig.normalize();
      expect(config.tracing.captureLogLevel).to.equal('warn');
    });

    it('should accept info from env var', () => {
      process.env.INSTANA_TRACING_CAPTURE_LOG_LEVEL = 'info';
      const config = coreConfig.normalize();
      expect(config.tracing.captureLogLevel).to.equal('info');
    });

    it('should accept error from env var', () => {
      process.env.INSTANA_TRACING_CAPTURE_LOG_LEVEL = 'error';
      const config = coreConfig.normalize();
      expect(config.tracing.captureLogLevel).to.equal('error');
    });

    it('should accept off from env var', () => {
      process.env.INSTANA_TRACING_CAPTURE_LOG_LEVEL = 'off';
      const config = coreConfig.normalize();
      expect(config.tracing.captureLogLevel).to.equal('off');
    });

    it('should normalize env var value to uppercase (lowercase "warn")', () => {
      process.env.INSTANA_TRACING_CAPTURE_LOG_LEVEL = 'warn';
      const config = coreConfig.normalize();
      expect(config.tracing.captureLogLevel).to.equal('warn');
    });

    it('should normalize env var value to uppercase (mixed case "Info")', () => {
      process.env.INSTANA_TRACING_CAPTURE_LOG_LEVEL = 'Info';
      const config = coreConfig.normalize();
      expect(config.tracing.captureLogLevel).to.equal('info');
    });

    it('should fall back to warn for an invalid env var value', () => {
      process.env.INSTANA_TRACING_CAPTURE_LOG_LEVEL = 'VERBOSE';
      const config = coreConfig.normalize();
      expect(config.tracing.captureLogLevel).to.equal('warn');
    });

    it('should accept info from in-code config', () => {
      const config = coreConfig.normalize({ userConfig: { tracing: { captureLogLevel: 'info' } } });
      expect(config.tracing.captureLogLevel).to.equal('info');
    });

    it('should accept off from in-code config', () => {
      const config = coreConfig.normalize({ userConfig: { tracing: { captureLogLevel: 'off' } } });
      expect(config.tracing.captureLogLevel).to.equal('off');
    });

    it('should fall back to warn for an invalid in-code config value', () => {
      const config = coreConfig.normalize({ userConfig: { tracing: { captureLogLevel: 'INVALID' } } });
      expect(config.tracing.captureLogLevel).to.equal('warn');
    });

    it('should give precedence to env var over in-code config', () => {
      process.env.INSTANA_TRACING_CAPTURE_LOG_LEVEL = 'error';
      const config = coreConfig.normalize({ userConfig: { tracing: { captureLogLevel: 'info' } } });
      expect(config.tracing.captureLogLevel).to.equal('error');
    });
  });
});
