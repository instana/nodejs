/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const { expect } = require('chai');

const config = require('@_local/core/test/config');
const { delay } = require('@_local/core/test/test_util');
const ProcessControls = require('@_local/collector/test/test_util/ProcessControls');
const globalAgent = require('@_local/collector/test/globalAgent');

const REQUESTS = 200;

module.exports = function () {
  describe('trace sampling', function () {
    this.timeout(config.getTestTimeout() * 2);
    globalAgent.setUpCleanUpHooks();
    const agentControls = globalAgent.instance;

    async function sendRequestsAndCountEntrySpans(controls) {
      for (let i = 0; i < REQUESTS; i++) {
        // eslint-disable-next-line no-await-in-loop
        await controls.sendRequest({ method: 'GET', path: '/' });
      }
      await delay(config.getTestTimeout() / 10);

      const spans = await agentControls.getSpans();
      return spans.filter(span => span.n === 'node.http.server').length;
    }

    function registerSuite({ title, env }, assertEntrySpanCount) {
      describe(title, () => {
        let controls;

        before(async () => {
          controls = new ProcessControls({
            dirname: __dirname,
            useGlobalAgent: true,
            env
          });
          await controls.startAndWaitForAgentConnection();
        });

        beforeEach(async () => {
          await agentControls.clearReceivedTraceData();
        });

        after(async () => {
          await controls.stop();
        });

        it(`must produce the expected number of entry spans for ${REQUESTS} requests`, async () => {
          const entrySpanCount = await sendRequestsAndCountEntrySpans(controls);
          // eslint-disable-next-line no-console
          console.log(`[sampling test] ${title}: ${entrySpanCount} entry spans for ${REQUESTS} requests`);
          assertEntrySpanCount(entrySpanCount);
        });
      });
    }

    registerSuite({ title: 'without sampling configured', env: {} }, entrySpanCount => {
      expect(entrySpanCount).to.equal(REQUESTS);
    });

    registerSuite({ title: 'with a sampling rate of 0%', env: { INSTANA_TEST_SAMPLING_RATE: '0' } }, entrySpanCount => {
      // 0 is not a valid rate (valid: integer 1-100). The sampling config is rejected and tracing behaves as if no
      // sampling was configured, so every request is traced.
      expect(entrySpanCount).to.equal(REQUESTS);
    });

    registerSuite({ title: 'with a sampling rate of 1%', env: { INSTANA_TEST_SAMPLING_RATE: '1' } }, entrySpanCount => {
      // Binomial(200, 0.01): mean 2, standard deviation ~1.4.
      // Allowed range: 0 to 10 entry spans (at most 5% of the 200 requests). 0 is a legitimate outcome (~13% of
      // runs), so there is no lower bound. The upper bound is ~5.7 sigma above the mean.
      expect(entrySpanCount).to.be.within(0, 10);
    });

    registerSuite(
      { title: 'with a sampling rate of 10%', env: { INSTANA_TEST_SAMPLING_RATE: '10' } },
      entrySpanCount => {
        // Binomial(200, 0.1): mean 20, standard deviation ~4.2.
        // Allowed range: 5 to 40 entry spans (2.5% to 20% of the 200 requests).
        // The lower bound is ~3.5 sigma below the mean, the upper bound ~4.7 sigma above it.
        expect(entrySpanCount).to.be.within(5, 40);
      }
    );

    registerSuite(
      { title: 'with a sampling rate of 50%', env: { INSTANA_TEST_SAMPLING_RATE: '50' } },
      entrySpanCount => {
        // Binomial(200, 0.5): mean 100, standard deviation ~7.1.
        // Allowed range: 60 to 140 entry spans (30% to 70% of the 200 requests), which is ~5.7 sigma on each side.
        expect(entrySpanCount).to.be.within(60, 140);
      }
    );

    registerSuite(
      { title: 'with a sampling rate of 100%', env: { INSTANA_TEST_SAMPLING_RATE: '100' } },
      entrySpanCount => {
        expect(entrySpanCount).to.equal(REQUESTS);
      }
    );
  });
};
