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

// 2^56 * (100 - rate) / 100
// span.sm.th is sent to the agent as a JSON number (a long). The agent stub parses the body into a JS number, which is
// exact for these two thresholds (2^55 and 3 * 2^54).
const THRESHOLD_50 = 36028797018963968; // 0x80000000000000
const EXPECTED_SM_50 = { s: 1, th: THRESHOLD_50, p: 4 };
const THRESHOLD_25 = 54043195528445952; // 0xc0000000000000

const traceId = '0af7651916cd43dd8448eb211c80319c';
const parentId = 'b7ad6b7169203331';
const traceparentSampled = `00-${traceId}-${parentId}-01`;
const traceparentNotSampled = `00-${traceId}-${parentId}-00`;

module.exports = function () {
  describe('trace sampling', function () {
    this.timeout(config.getTestTimeout() * 2);
    globalAgent.setUpCleanUpHooks();
    const agentControls = globalAgent.instance;

    async function getEntrySpans() {
      const spans = await agentControls.getSpans();
      // The /downstream endpoint of the test app calls a second HTTP server in the same process, which creates a
      // second entry span whose parent is the exit span of the app. We only look at the entry spans of the app server
      // itself: they either start a trace (no parent) or continue the upstream trace of the test (parent: parentId).
      return spans.filter(
        span => span.n === 'node.http.server' && span.k === constants.ENTRY && (span.p == null || span.p === parentId)
      );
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
        // The lower bound is ~3.5 sigma below the mean, the upper bound ~4.7 sigma above it.
        expect(entrySpanCount).to.be.within(5, 40);
      })
    );

    function registerRate50Tests(getControls) {
      describe('a trace that starts at this service', () => {
        it('must propagate the decision of every trace consistently and describe sampled traces', async () => {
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
          expect(sampled).to.be.greaterThan(0);
          expect(notSampled).to.be.greaterThan(0);

          await delay(config.getTestTimeout() / 10);
          const spans = await getEntrySpans();
          expect(spans).to.have.lengthOf(sampled);
          spans.forEach(span => expect(span.sm).to.deep.equal({ s: 1, th: THRESHOLD_50, p: 4 }));
        });
      });

      describe('all spans of a sampled trace', () => {
        it('must carry the sampling metadata, also exit spans and the spans of the downstream call', async () => {
          // Repeat until one trace has been sampled (50%).
          let traceIdOfSampledTrace;
          for (let i = 0; i < 40 && !traceIdOfSampledTrace; i++) {
            // eslint-disable-next-line no-await-in-loop
            const propagated = await getControls().sendRequest({ method: 'GET', path: '/downstream' });
            if (propagated['x-instana-l'] === '1') {
              traceIdOfSampledTrace = propagated['x-instana-t'];
            }
          }
          expect(traceIdOfSampledTrace).to.exist;

          await retry(async () => {
            const spans = (await agentControls.getSpans()).filter(span => span.t === traceIdOfSampledTrace);
            // entry span, http exit span, and the entry span of the downstream server
            expect(spans.map(span => span.k)).to.include.members([constants.ENTRY, constants.EXIT]);
            expect(spans.length).to.be.at.least(3);
            spans.forEach(span => expect(span.sm, `${span.n} (kind ${span.k})`).to.deep.equal(EXPECTED_SM_50));
          });
        });
      });

      describe('a trace that comes from another service', () => {
        it('must respect a sampled upstream decision, set sm and forward ot unchanged', async () => {
          // Repeat a few times: a local decision would reject about half of the (random) trace IDs, an upstream
          // decision must be respected every time.
          for (let i = 0; i < 10; i++) {
            // eslint-disable-next-line no-await-in-loop
            const propagated = await getControls().sendRequest({
              method: 'GET',
              path: '/downstream',
              headers: {
                traceparent: traceparentSampled,
                tracestate: 'rojo=00f067aa0ba902b7,ot=th:c'
              }
            });
            expect(propagated['x-instana-l']).to.equal('1');
            expect(propagated.traceparent).to.match(new RegExp(`^00-${traceId}-[0-9a-f]{16}-01$`));
            expect(propagated.tracestate).to.match(
              /^in=[0-9a-f]+;[0-9a-f]{16};pr:4;ty:1,rojo=00f067aa0ba902b7,ot=th:c$/
            );
          }

          await retry(async () => {
            const spans = await getEntrySpans();
            expect(spans).to.have.lengthOf(10);
            spans.forEach(span => {
              expect(span.p).to.equal(parentId);
              expect(span.sm).to.deep.equal({ s: 1, th: THRESHOLD_25, p: 4 });
            });
          });
        });

        it('must not add sm, pr, ty if the upstream sent no threshold', async () => {
          const propagated = await getControls().sendRequest({
            method: 'GET',
            path: '/downstream',
            headers: { traceparent: traceparentSampled, tracestate: 'rojo=00f067aa0ba902b7' }
          });
          expect(propagated['x-instana-l']).to.equal('1');
          expect(propagated.tracestate).to.match(/^in=[0-9a-f]+;[0-9a-f]{16},rojo=00f067aa0ba902b7$/);

          await retry(async () => {
            const spans = await getEntrySpans();
            expect(spans).to.have.lengthOf(1);
            expect(spans[0].sm).to.not.exist;
          });
        });

        it('must respect an unsampled upstream decision (traceparent), create no span and preserve ot', async () => {
          const propagated = await getControls().sendRequest({
            method: 'GET',
            path: '/downstream',
            headers: { traceparent: traceparentNotSampled, tracestate: 'ot=th:c,rojo=00f067aa0ba902b7' }
          });
          expect(propagated['x-instana-l']).to.equal('0');
          expect(propagated.traceparent).to.equal(traceparentNotSampled);
          expect(propagated.tracestate).to.equal('ot=th:c,rojo=00f067aa0ba902b7');

          await delay(config.getTestTimeout() / 10);
          expect(await getEntrySpans()).to.have.lengthOf(0);
        });

        it('must let X-INSTANA-L take precedence over the traceparent sampled flag', async () => {
          const propagated = await getControls().sendRequest({
            method: 'GET',
            path: '/downstream',
            headers: { traceparent: traceparentSampled, tracestate: 'ot=th:c', 'X-INSTANA-L': '0' }
          });
          expect(propagated['x-instana-l']).to.equal('0');
          expect(propagated.tracestate).to.equal('ot=th:c');

          await delay(config.getTestTimeout() / 10);
          expect(await getEntrySpans()).to.have.lengthOf(0);
        });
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
      { title: 'with a sampling rate of 100%', env: { INSTANA_TEST_SAMPLING_RATE: '100' } },
      getControls => {
        registerDistributionTest(getControls, entrySpanCount => expect(entrySpanCount).to.equal(REQUESTS));

        it('must behave exactly as without sampling: no sm, no pr/ty, no ot', async () => {
          const propagated = await getControls().sendRequest({ method: 'GET', path: '/downstream' });
          expect(propagated['x-instana-l']).to.equal('1');
          expect(propagated.tracestate).to.match(/^in=[0-9a-f]+;[0-9a-f]{16}$/);

          await retry(async () => {
            const spans = await getEntrySpans();
            expect(spans).to.have.lengthOf(1);
            expect(spans[0].sm).to.not.exist;
          });
        });
      }
    );
  });
};
