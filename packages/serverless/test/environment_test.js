/*
 * (c) Copyright IBM Corp. 2021
 * (c) Copyright Instana Inc. and contributors 2019
 */

'use strict';

const expect = require('chai').expect;
const environmentUtil = require('../src/environment');
const testUtil = require('@_local/core/test/test_util');

describe('environment util', () => {
  const valuesBeforeTest = {};
  const keys = [
    //
    'INSTANA_ENDPOINT_URL',
    'INSTANA_AGENT_KEY',
    'INSTANA_ZONE',
    'INSTANA_TAGS',
    'INSTANA_TRACING_OTLP_ENABLED',
    'OTEL_EXPORTER_OTLP_ENDPOINT',
    'OTEL_EXPORTER_OTLP_TRACES_ENDPOINT',
    'OTEL_EXPORTER_OTLP_LOGS_ENDPOINT'
  ];

  before(() => {
    environmentUtil.init({ logger: testUtil.createFakeLogger() });
    keys.forEach(key => {
      valuesBeforeTest[key] = process.env[key];
    });
  });

  beforeEach(() => {
    reset();
  });

  afterEach(() => {
    reset();
  });

  function reset() {
    environmentUtil._reset();
    keys.forEach(key => {
      if (valuesBeforeTest[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = valuesBeforeTest[key];
      }
    });
  }

  it('must parse valid URLs', () => {
    validate('https://example.com:8443', 'dummy-key');
    expect(environmentUtil.isValid()).to.be.true;
    expect(environmentUtil.getBackendHost()).to.equal('example.com');
    expect(environmentUtil.getBackendPort()).to.equal('8443');
    expect(environmentUtil.getBackendPath()).to.equal('/');
  });

  it('must parse valid URLs with a path', () => {
    validate('https://example.com:8443/serverless', 'dummy-key');
    expect(environmentUtil.isValid()).to.be.true;
    expect(environmentUtil.getBackendHost()).to.equal('example.com');
    expect(environmentUtil.getBackendPort()).to.equal('8443');
    expect(environmentUtil.getBackendPath()).to.equal('/serverless');
  });

  it('must complain if Instana key is not set', () => {
    validate('https://example.com:8443');
    expect(environmentUtil.isValid()).to.be.false;
  });

  it('is valid if an alternative validator is passed in', () => {
    const validateInstanaAgentKey = () => true;

    validate('https://example.com:8443', null, validateInstanaAgentKey);
    expect(environmentUtil.isValid()).to.be.true;
  });

  it('is not valid if an alternative validator is passed in which returns false', () => {
    const validateInstanaAgentKey = () => null;

    validate('https://example.com:8443', null, validateInstanaAgentKey);
    expect(environmentUtil.isValid()).to.be.false;
  });

  describe('OTLP', () => {
    it('is valid without INSTANA_ENDPOINT_URL and INSTANA_AGENT_KEY with an endpoint', () => {
      process.env.INSTANA_TRACING_OTLP_ENABLED = 'true';
      process.env.OTEL_EXPORTER_OTLP_ENDPOINT = 'http://otel-collector:4318';
      environmentUtil.validate();
      expect(environmentUtil.isValid()).to.be.true;
    });

    it('accepts "1" as enabled value', () => {
      process.env.INSTANA_TRACING_OTLP_ENABLED = '1';
      process.env.OTEL_EXPORTER_OTLP_ENDPOINT = 'http://otel-collector:4318';
      environmentUtil.validate();
      expect(environmentUtil.isValid()).to.be.true;
    });

    it('is valid with only a traces endpoint', () => {
      process.env.INSTANA_TRACING_OTLP_ENABLED = 'true';
      process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT = 'http://a:4318/v1/traces';
      environmentUtil.validate();
      expect(environmentUtil.isValid()).to.be.true;
    });

    it('is valid with only a logs endpoint', () => {
      process.env.INSTANA_TRACING_OTLP_ENABLED = 'true';
      process.env.OTEL_EXPORTER_OTLP_LOGS_ENDPOINT = 'http://a:4318/v1/logs';
      environmentUtil.validate();
      expect(environmentUtil.isValid()).to.be.true;
    });

    it('is not valid without any endpoint, and does not fall back to INSTANA_ENDPOINT_URL', () => {
      process.env.INSTANA_ENDPOINT_URL = 'https://example.com:8443';
      process.env.INSTANA_AGENT_KEY = 'dummy-key';
      process.env.INSTANA_TRACING_OTLP_ENABLED = 'true';
      environmentUtil.validate();
      expect(environmentUtil.isValid()).to.be.false;
    });

    it('does not call the alternative agent key validator', () => {
      process.env.INSTANA_TRACING_OTLP_ENABLED = 'true';
      process.env.OTEL_EXPORTER_OTLP_ENDPOINT = 'http://a:4318';
      let called = false;
      environmentUtil.validate({
        validateInstanaAgentKey: () => {
          called = true;
          return false;
        }
      });
      expect(called).to.be.false;
      expect(environmentUtil.isValid()).to.be.true;
    });

    it('does not use the OTLP shortcut if OTLP is not enabled', () => {
      process.env.INSTANA_TRACING_OTLP_ENABLED = 'false';
      process.env.OTEL_EXPORTER_OTLP_ENDPOINT = 'http://a:4318';
      environmentUtil.validate();
      expect(environmentUtil.isValid()).to.be.false;
    });
  });

  it('must reject non-TLS URLs', () => {
    validate('http://example.com:8443', 'dummy-key');
    expect(environmentUtil.isValid()).to.be.false;
    expect(environmentUtil.getBackendHost()).to.not.exist;
    expect(environmentUtil.getBackendPort()).to.not.exist;
  });

  it('must reject bogus protocols', () => {
    validate('oink://example.com:8443', 'dummy-key');
    expect(environmentUtil.isValid()).to.be.false;
    expect(environmentUtil.getBackendHost()).to.not.exist;
    expect(environmentUtil.getBackendPort()).to.not.exist;
  });

  it('must reject malformed URLs', () => {
    validate('https://^^:asdf:forbidden>>characters:8443', 'dummy-key');
    expect(environmentUtil.isValid()).to.be.false;
    expect(environmentUtil.getBackendHost()).to.not.exist;
    expect(environmentUtil.getBackendPort()).to.not.exist;
  });

  it('must use the default port if not specified', () => {
    validate('https://example.com', 'dummy-key');
    expect(environmentUtil.isValid()).to.be.true;
    expect(environmentUtil.getBackendHost()).to.equal('example.com');
    expect(environmentUtil.getBackendPort()).to.equal('443');
    expect(environmentUtil.getBackendPath()).to.equal('/');
  });

  it('must use the default port if not specified but a path is included', () => {
    validate('https://example.com/serverless', 'dummy-key');
    expect(environmentUtil.isValid()).to.be.true;
    expect(environmentUtil.getBackendHost()).to.equal('example.com');
    expect(environmentUtil.getBackendPort()).to.equal('443');
    expect(environmentUtil.getBackendPath()).to.equal('/serverless');
  });

  it('must sanitize url', () => {
    validate('https://example.com:8443 ', 'dummy-key');
    expect(environmentUtil.isValid()).to.be.true;
    expect(environmentUtil.getBackendHost()).to.equal('example.com');
    expect(environmentUtil.getBackendPort()).to.equal('8443');
    expect(environmentUtil.getBackendPath()).to.equal('/');
  });

  it('getCustomZone() must respond with undefined when INSTANA_ZONE is not set', () => {
    expect(environmentUtil.getCustomZone()).to.be.undefined;
  });

  it('getTags() must respond with undefined when INSTANA_TAGS is not set', () => {
    environmentUtil._parseTags();
    expect(environmentUtil.getTags()).to.be.undefined;
  });

  it('getTags() must respond with undefined when INSTANA_TAGS is only whitespace', () => {
    process.env.INSTANA_TAGS = '  \t \n\r \t ';
    environmentUtil._parseTags();
    expect(environmentUtil.getTags()).to.be.undefined;
  });

  it('getTags() must respond with a single tag when INSTANA_TAGS has no commas', () => {
    process.env.INSTANA_TAGS = ' this is my tag ';
    environmentUtil._parseTags();
    expect(environmentUtil.getTags()).to.deep.equal({
      'this is my tag': null
    });
  });

  it('must parse INSTANA_TAGS', () => {
    process.env.INSTANA_TAGS = ' tag_with_value = a value with spaces , tag_without_value ';
    environmentUtil._parseTags();
    expect(environmentUtil.getTags()).to.deep.equal({
      tag_with_value: ' a value with spaces ',
      tag_without_value: null
    });
  });

  it('should correctly parse instanaEndpointUrl ending with a trailing slash and root path', () => {
    validate('https://example.com:8443/', 'dummy-key');
    expect(environmentUtil.isValid()).to.be.true;
    expect(environmentUtil.getBackendHost()).to.equal('example.com');
    expect(environmentUtil.getBackendPort()).to.equal('8443');
    expect(environmentUtil.getBackendPath()).to.equal('/');
  });

  it('should correctly parse instanaEndpointUrl ending with a trailing slash and subpath', () => {
    validate('https://example.com:8443/serverless/', 'dummy-key');
    expect(environmentUtil.isValid()).to.be.true;
    expect(environmentUtil.getBackendHost()).to.equal('example.com');
    expect(environmentUtil.getBackendPort()).to.equal('8443');
    expect(environmentUtil.getBackendPath()).to.equal('/serverless');
  });

  function validate(instanaEndpointUrl, instanaAgentKey, validateInstanaAgentKey) {
    if (instanaEndpointUrl) {
      process.env.INSTANA_ENDPOINT_URL = instanaEndpointUrl;
    }
    if (instanaAgentKey) {
      process.env.INSTANA_AGENT_KEY = instanaAgentKey;
    }

    if (validateInstanaAgentKey) {
      environmentUtil.validate({ validateInstanaAgentKey });
    } else {
      environmentUtil.validate();
    }
  }
});
