/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const { expect } = require('chai');

const constants = require('@_local/core').tracing.constants;
const config = require('@_local/core/test/config');
const { delay, retry } = require('@_local/core/test/test_util');
const ProcessControls = require('@_local/collector/test/test_util/ProcessControls');
const globalAgent = require('@_local/collector/test/globalAgent');

const REQUESTS = 200;

// 2^56 * (100 - rate) / 100, as a decimal string
const THRESHOLD_50 = '36028797018963968'; // 0x80000000000000

module.exports = function () {
  describe('trace sampling', function () {
    this.timeout(config.getTestTimeout() * 2);
    globalAgent.setUpCleanUpHooks();
    const agentControls = globalAgent.instance;

    async function getEntrySpans() {
      const spans = await agentControls.getSpans();
      // The /downstream endpoint of the test app calls a second HTTP server in the same process, which creates a
      // second entry span (with a parent). We only look at the entry spans of the app server itself, they start a
      // trace.
      return spans.filter(span => span.n === 'node.http.server' && span.k === constants.ENTRY && span.p == null);
    }

    function registerSuite({ title, env, http2 = false }, registerTests) {
      describe(title, () => {
        let controls;

        before(async () => {
          controls = new ProcessControls({
            dirname: __dirname,
            useGlobalAgent: true,
            http2,
            appUsesHttps: http2,
            env: http2 ? { ...env, APP_USES_HTTP2: 'true' } : env
          });
          await controls.startAndWaitForAgentConnection();
        });

        beforeEach(async () => {
          await agentControls.clearReceivedTraceData();
        });

        after(async () => {
          await controls.stop();
        });

        registerTests(() => controls);
      });
    }

    function registerDistributionTest(getControls, assertEntrySpanCount) {
      it(`must produce the expected number of entry spans for ${REQUESTS} requests`, async () => {
        for (let i = 0; i < REQUESTS; i++) {
          // eslint-disable-next-line no-await-in-loop
          await getControls().sendRequest({ method: 'GET', path: '/' });
        }
        await delay(config.getTestTimeout() / 10);
        assertEntrySpanCount((await getEntrySpans()).length);
      });
    }

    registerSuite({ title: 'without sampling configured', env: {} }, getControls => {
      registerDistributionTest(getControls, entrySpanCount => expect(entrySpanCount).to.equal(REQUESTS));

      it('must not add sampling details to spans or to the propagated trace context', async () => {
        const propagated = await getControls().sendRequest({ method: 'GET', path: '/downstream' });
        expect(propagated['x-instana-l']).to.equal('1');
        expect(propagated.traceparent).to.match(/^00-[0-9a-f]{32}-[0-9a-f]{16}-03$/);
        expect(propagated.tracestate).to.match(/^in=[0-9a-f]+;[0-9a-f]{16}$/);

        await retry(async () => {
          const spans = await getEntrySpans();
          expect(spans).to.have.lengthOf(1);
          expect(spans[0].sm).to.not.exist;
        });
      });
    });

    registerSuite({ title: 'with a sampling rate of 0%', env: { INSTANA_TEST_SAMPLING_RATE: '0' } }, getControls =>
      // 0 is not a valid rate (valid: integer 1-100). The sampling config is rejected and tracing behaves as if no
      // sampling was configured, so every request is traced.
      registerDistributionTest(getControls, entrySpanCount => expect(entrySpanCount).to.equal(REQUESTS))
    );

    registerSuite({ title: 'with a sampling rate of 200%', env: { INSTANA_TEST_SAMPLING_RATE: '200' } }, getControls =>
      // 200 is not a valid rate (valid: integer 1-100). The sampling config is rejected and tracing behaves as if no
      // sampling was configured, so every request is traced.
      registerDistributionTest(getControls, entrySpanCount => expect(entrySpanCount).to.equal(REQUESTS))
    );

    registerSuite({ title: 'with a sampling rate of 1%', env: { INSTANA_TEST_SAMPLING_RATE: '1' } }, getControls =>
      registerDistributionTest(getControls, entrySpanCount => {
        // Binomial(200, 0.01): mean 2, standard deviation ~1.4.
        // Allowed range: 0 to 10 entry spans (at most 5% of the 200 requests). 0 is a legitimate outcome (~13% of
        // runs), so there is no lower bound. The upper bound is ~5.7 sigma above the mean.
        expect(entrySpanCount).to.be.within(0, 10);
      })
    );

    registerSuite({ title: 'with a sampling rate of 10%', env: { INSTANA_TEST_SAMPLING_RATE: '10' } }, getControls =>
      registerDistributionTest(getControls, entrySpanCount => {
        // Binomial(200, 0.1): mean 20, standard deviation ~4.2.
        // Allowed range: 5 to 40 entry spans (2.5% to 20% of the 200 requests).
        expect(entrySpanCount).to.be.within(5, 40);
      })
    );

    function registerRate50Tests(getControls) {
      it('must propagate the decision of every new trace consistently and describe sampled traces', async () => {
        // Every request starts a new trace. Whatever is decided has to be visible in everything that is propagated
        // downstream, and sampled traces have to carry their sampling metadata.
        let sampled = 0;
        let notSampled = 0;
        for (let i = 0; i < 40; i++) {
          // eslint-disable-next-line no-await-in-loop
          const propagated = await getControls().sendRequest({ method: 'GET', path: '/downstream' });
          if (propagated['x-instana-l'] === '1') {
            sampled++;
            expect(propagated.traceparent).to.match(/^00-[0-9a-f]{32}-[0-9a-f]{16}-03$/);
            expect(propagated.tracestate).to.match(/^in=[0-9a-f]+;[0-9a-f]{16};pr:4;ty:1,ot=th:8$/);
          } else {
            notSampled++;
            expect(propagated['x-instana-l']).to.equal('0');
            expect(propagated['x-instana-t']).to.not.exist;
            expect(propagated.traceparent).to.match(/^00-[0-9a-f]{32}-[0-9a-f]{16}-02$/);
            // The in and ot key-value pairs are only written for sampled traces.
            expect(propagated.tracestate).to.not.exist;
          }
        }
        // With 40 requests at 50%, each of these is missing with a probability of 2^-39.
        expect(sampled).to.be.greaterThan(0);
        expect(notSampled).to.be.greaterThan(0);

        await delay(config.getTestTimeout() / 10);
        const spans = await getEntrySpans();
        expect(spans).to.have.lengthOf(sampled);
        spans.forEach(span => expect(span.sm).to.deep.equal({ s: 1, th: THRESHOLD_50, p: 4 }));
      });
    }

    registerSuite({ title: 'with a sampling rate of 50%', env: { INSTANA_TEST_SAMPLING_RATE: '50' } }, getControls => {
      registerDistributionTest(getControls, entrySpanCount => {
        // Binomial(200, 0.5): mean 100, standard deviation ~7.1.
        // Allowed range: 60 to 140 entry spans (30% to 70% of the 200 requests), which is ~5.7 sigma on each side.
        expect(entrySpanCount).to.be.within(60, 140);
      });

      registerRate50Tests(getControls);
    });

    registerSuite(
      { title: 'with a sampling rate of 50% (HTTP/2 server)', env: { INSTANA_TEST_SAMPLING_RATE: '50' }, http2: true },
      getControls => registerRate50Tests(getControls)
    );

    registerSuite(
      // No local sampling config: the decision comes only from the incoming tracestate.
      { title: 'a trace from OpenTelemetry without sampling configured', env: {} },
      getControls => {
        const traceId = '0af7651916cd43dd8448eb211c80319c';
        const parentId = 'b7ad6b7169203331';

        async function getContinuedEntrySpans() {
          const spans = await agentControls.getSpans();
          return spans.filter(span => span.n === 'node.http.server' && span.k === constants.ENTRY && span.p === parentId);
        }

        it('must respect an upstream sampled decision: span.sm from ot, pr:4;ty:1 added, ot forwarded unchanged', async () => {
          const propagated = await getControls().sendRequest({
            method: 'GET',
            path: '/downstream',
            headers: { traceparent: `00-${traceId}-${parentId}-01`, tracestate: 'ot=th:8,rojo=00f067aa0ba902b7' }
          });
          expect(propagated['x-instana-l']).to.equal('1');
          expect(propagated.traceparent).to.match(/^00-0af7651916cd43dd8448eb211c80319c-[0-9a-f]{16}-0[13]$/);
          expect(propagated.tracestate).to.match(/^in=[0-9a-f]+;[0-9a-f]{16};pr:4;ty:1,ot=th:8,rojo=00f067aa0ba902b7$/);

          await retry(async () => {
            const spans = await getContinuedEntrySpans();
            expect(spans).to.have.lengthOf(1);
            expect(spans[0].sm).to.deep.equal({ s: 1, th: THRESHOLD_50, p: 4 });
          });
        });

        it('must respect an upstream unsampled decision: no span, ot forwarded unchanged', async () => {
          const propagated = await getControls().sendRequest({
            method: 'GET',
            path: '/downstream',
            headers: { traceparent: `00-${traceId}-${parentId}-00`, tracestate: 'ot=th:8,rojo=00f067aa0ba902b7' }
          });
          expect(propagated['x-instana-l']).to.equal('0');
          expect(propagated.traceparent).to.match(/-0[02]$/);
          expect(propagated.tracestate).to.include('ot=th:8');

          await delay(config.getTestTimeout() / 10);
          expect(await getContinuedEntrySpans()).to.have.lengthOf(0);
        });
      }
    );

    registerSuite(
      { title: 'with a sampling rate of 100%', env: { INSTANA_TEST_SAMPLING_RATE: '100' } },
      getControls => {
        registerDistributionTest(getControls, entrySpanCount => expect(entrySpanCount).to.equal(REQUESTS));

        it('must sample every trace and describe it with th=0', async () => {
          const propagated = await getControls().sendRequest({ method: 'GET', path: '/downstream' });
          expect(propagated['x-instana-l']).to.equal('1');
          expect(propagated.tracestate).to.match(/^in=[0-9a-f]+;[0-9a-f]{16};pr:4;ty:1,ot=th:0$/);

          await retry(async () => {
            const spans = await getEntrySpans();
            expect(spans).to.have.lengthOf(1);
            expect(spans[0].sm).to.deep.equal({ s: 1, th: '0', p: 4 });
          });
        });
      }
    );
  });
};
