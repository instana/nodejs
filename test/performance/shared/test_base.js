/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const { expect } = require('chai');

const cases = require('./scenarios');
const { startEnvironment, writeResults } = require('./runner');

// Format the receiver must have gotten the spans in. The no-tracing variant must not send anything.
const expectedFormat = {
  'no-tracing': null,
  instana: 'instana',
  otlp: 'otlp'
};

/**
 * Defines the suite for one variant. Every case is a test: it fails when requests fail, when spans get lost or when
 * the spans arrive in the wrong format. The measured numbers are written to results/<variant>.json and compared by
 * compare.js.
 */
module.exports = function (variant) {
  describe(`performance: ${variant}`, function () {
    let environment;
    const results = [];

    before(async () => {
      environment = await startEnvironment(variant);
    });

    after(() => {
      if (environment) environment.stop();
      if (results.length) writeResults(variant, results);
    });

    cases.forEach(scenario => {
      it(`${scenario.name}: ${scenario.description}`, async () => {
        const result = await environment.runCase(scenario);
        results.push(result);

        expect(result.errors, `failed requests: ${JSON.stringify(result.errorReasons)}`).to.equal(0);

        const format = expectedFormat[variant];
        if (!format) {
          expect(result.spans.received).to.equal(0);
          return;
        }

        expect(result.spans.lost, `expected ${result.spans.expected}, got ${result.spans.received}`).to.equal(0);
        const other = format === 'otlp' ? 'instana' : 'otlp';
        expect(result.spans.formats[format], `payloads in ${format} format`).to.be.greaterThan(0);
        expect(result.spans.formats[other], `payloads in ${other} format`).to.equal(0);
      });
    });
  });
};
