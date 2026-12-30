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
const THRESHOLD_25 = '54043195528445952'; // 0xc0000000000000

// The HTTP processing rules of the specification (and scenario 13) say: the trace ID of Instana is the rightmost
// 16 characters of the trace ID of traceparent. The examples of scenarios 2, 4, 7, 8, 9 and 10 show the
// leftmost 16 characters in X-INSTANA-T and in the in key-value pair, which is a mistake in those examples.
const instanaTraceId = w3cTraceId => w3cTraceId.slice(-16);

module.exports = function () {
  describe('trace sampling', function () {
    this.timeout(config.getTestTimeout() * 2);
    globalAgent.setUpCleanUpHooks();
    const agentControls = globalAgent.instance;

    // ---------------------------------------------------------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------------------------------------------------------

    async function getEntrySpans() {
      const spans = await agentControls.getSpans();
      // The /downstream endpoint of the test app calls a second HTTP server in the same process, which creates a
      // second entry span (with a parent). We only look at the entry spans of the app server itself, they start a
      // trace.
      return spans.filter(span => span.n === 'node.http.server' && span.k === constants.ENTRY && span.p == null);
    }

    // The entry span of the test app that continues a trace, that is the entry span with the given parent ID. The test
    // app calls a second HTTP server in the same process (path /), its entry span is not what we are looking for.
    async function getContinuedEntrySpans(parentId) {
      const spans = await agentControls.getSpans();
      return spans.filter(
        span =>
          span.n === 'node.http.server' &&
          span.k === constants.ENTRY &&
          span.p === parentId &&
          span.data.http.url === '/downstream'
      );
    }

    async function expectContinuedEntrySpan(parentId) {
      return retry(async () => {
        const spans = await getContinuedEntrySpans(parentId);
        expect(spans).to.have.lengthOf(1);
        return spans[0];
      });
    }

    // The exit span (http client) of the test app with the given span ID, that is the span ID that has been propagated
    // downstream in X-INSTANA-S.
    async function expectExitSpan(spanId) {
      return retry(async () => {
        const spans = (await agentControls.getSpans()).filter(span => span.s === spanId && span.k === constants.EXIT);
        expect(spans).to.have.lengthOf(1);
        return spans[0];
      });
    }

    async function expectNoContinuedEntrySpan(parentId) {
      await delay(config.getTestTimeout() / 10);
      expect(await getContinuedEntrySpans(parentId)).to.have.lengthOf(0);
    }

    // Starts new traces until one of them has been sampled and returns what this service propagated downstream.
    async function sendUntilSampled(getControls) {
      for (let i = 0; i < 100; i++) {
        // eslint-disable-next-line no-await-in-loop
        const propagated = await getControls().sendRequest({ method: 'GET', path: '/downstream' });
        if (propagated['x-instana-l'] === '1') {
          return propagated;
        }
      }
      throw new Error('None of 100 new traces has been sampled.');
    }

    // Asserts what is propagated downstream when a trace is traced by this service. The ID of the exit span is in
    // X-INSTANA-S, and has to be the parent ID in traceparent and the span ID in the in key-value pair of tracestate.
    function expectTraced(propagated, { traceId, w3cTraceId, flags, tracestate }) {
      expect(propagated['x-instana-l']).to.equal('1');
      expect(propagated['x-instana-t']).to.equal(traceId);
      const exitSpanId = propagated['x-instana-s'];
      expect(exitSpanId).to.match(/^[0-9a-f]{16}$/);
      expect(propagated.traceparent).to.equal(`00-${w3cTraceId}-${exitSpanId}-${flags}`);
      expect(propagated.tracestate).to.equal(tracestate(exitSpanId));
    }

    // Sends a request to the /downstream endpoint of the test app, with the given headers of an upstream service.
    function sendDownstream(getControls, headers) {
      return getControls().sendRequest({ method: 'GET', path: '/downstream', headers });
    }

    // OpenTelemetry has sampled a trace and Instana continues it: The trace is traced, the ot key-value pair is
    // forwarded unchanged, in is added in front of it with the defaults pr:4;ty:1, span.sm carries th of ot.
    async function expectSampledTraceContinued(
      getControls,
      { traceId, parentId, tracestate, expectedTracestate, expectedSm }
    ) {
      const t = instanaTraceId(traceId);
      const propagated = await sendDownstream(getControls, { traceparent: `00-${traceId}-${parentId}-01`, tracestate });
      expectTraced(propagated, {
        traceId: t,
        w3cTraceId: traceId,
        flags: '01',
        tracestate: exitSpanId => expectedTracestate(t, exitSpanId)
      });

      const span = await expectContinuedEntrySpan(parentId);
      expect(span.tp).to.equal(true);
      expect(span.lt).to.equal(traceId);
      expect(span.sm).to.deep.equal(expectedSm);
      expect((await expectExitSpan(propagated['x-instana-s'])).sm).to.deep.equal(expectedSm);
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

    // ---------------------------------------------------------------------------------------------------------------
    // Distribution of sampled traces for a configured sampling rate (not tied to a scenario of the specification)
    // ---------------------------------------------------------------------------------------------------------------

    describe('distribution of sampled traces', () => {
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

      registerSuite({ title: 'with a sampling rate of 50%', env: { INSTANA_TEST_SAMPLING_RATE: '50' } }, getControls =>
        registerDistributionTest(getControls, entrySpanCount => {
          // Binomial(200, 0.5): mean 100, standard deviation ~7.1.
          // Allowed range: 60 to 140 entry spans (30% to 70% of the 200 requests), which is ~5.7 sigma on each side.
          expect(entrySpanCount).to.be.within(60, 140);
        })
      );
    });

    // ---------------------------------------------------------------------------------------------------------------
    // Scenario 1: a new trace is sampled by the configured rate or threshold
    // ---------------------------------------------------------------------------------------------------------------

    describe('Scenario 1: a sampled new trace is described by pr, ty and th', () => {
      registerSuite(
        { title: 'with a sampling rate of 25%', env: { INSTANA_TEST_SAMPLING_RATE: '25' } },
        getControls => {
          it('must describe a sampled new trace with the defaults pr:4;ty:1, th in hex without zeros', async () => {
            const propagated = await sendUntilSampled(getControls);
            const traceId = propagated['x-instana-t'];
            const exitSpanId = propagated['x-instana-s'];
            expect(propagated.traceparent).to.match(new RegExp(`^00-[0-9a-f]{32}-${exitSpanId}-0[13]$`));
            expect(propagated.tracestate).to.equal(`in=${traceId};${exitSpanId};pr:4;ty:1,ot=th:c`);

            const span = await retry(async () => {
              const spans = (await getEntrySpans()).filter(entrySpan => entrySpan.t === traceId);
              expect(spans).to.have.lengthOf(1);
              return spans[0];
            });
            expect(span.sm).to.deep.equal({ s: 1, th: THRESHOLD_25, p: 4 });
          });
        }
      );

      // The way the Trace Volume Manager (TVM) configures sampling: threshold (25%), type and precision 14.
      registerSuite(
        {
          title: 'with a sampling threshold of 25% and a precision of 14',
          env: { INSTANA_TEST_SAMPLING_THRESHOLD: THRESHOLD_25, INSTANA_TEST_SAMPLING_PRECISION: '14' }
        },
        getControls => {
          it('threshold-based configuration: must describe a sampled new trace with pr:14', async () => {
            const propagated = await sendUntilSampled(getControls);
            const traceId = propagated['x-instana-t'];
            const exitSpanId = propagated['x-instana-s'];
            expect(propagated.traceparent).to.match(new RegExp(`^00-[0-9a-f]{32}-${exitSpanId}-0[13]$`));
            expect(propagated.tracestate).to.equal(`in=${traceId};${exitSpanId};pr:14;ty:1,ot=th:c`);

            const span = await retry(async () => {
              const spans = (await getEntrySpans()).filter(entrySpan => entrySpan.t === traceId);
              expect(spans).to.have.lengthOf(1);
              return spans[0];
            });
            expect(span.sm).to.deep.equal({ s: 1, th: THRESHOLD_25, p: 14 });
          });
        }
      );
    });

    // ---------------------------------------------------------------------------------------------------------------
    // Scenario 2: OpenTelemetry starts a sampled trace, Instana continues it
    // ---------------------------------------------------------------------------------------------------------------

    describe('Scenario 2: OpenTelemetry starts a sampled trace', () => {
      // No local sampling config: the decision comes only from the incoming headers.
      registerSuite({ title: 'a trace from another service without sampling configured', env: {} }, getControls => {
        it('must respect an upstream sampled decision: span.sm from ot, pr:4;ty:1 added, ot forwarded unchanged', async () => {
          const traceId = '0af7651916cd43dd8448eb211c80319c';
          const parentId = 'b7ad6b7169203331';
          const propagated = await sendDownstream(getControls, {
            traceparent: `00-${traceId}-${parentId}-01`,
            tracestate: 'ot=th:8,rojo=00f067aa0ba902b7'
          });
          expect(propagated['x-instana-l']).to.equal('1');
          expect(propagated.traceparent).to.match(/^00-0af7651916cd43dd8448eb211c80319c-[0-9a-f]{16}-0[13]$/);
          expect(propagated.tracestate).to.match(/^in=[0-9a-f]+;[0-9a-f]{16};pr:4;ty:1,ot=th:8,rojo=00f067aa0ba902b7$/);

          const span = await expectContinuedEntrySpan(parentId);
          expect(span.sm).to.deep.equal({ s: 1, th: THRESHOLD_50, p: 4 });
        });

        it('case A: OpenTelemetry starts a sampled trace with rv', () =>
          expectSampledTraceContinued(getControls, {
            traceId: '8b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e',
            parentId: '8b1c2d3e4f5a6b7c',
            tracestate: 'ot=rv:c7e9f1a3b5d7e9;th:8',
            expectedTracestate: (t, s) => `in=${t};${s};pr:4;ty:1,ot=rv:c7e9f1a3b5d7e9;th:8`,
            expectedSm: { s: 1, th: THRESHOLD_50, p: 4 }
          }));

        it('case B: OpenTelemetry starts a sampled trace without rv', () =>
          expectSampledTraceContinued(getControls, {
            traceId: '8b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5f',
            parentId: '8b1c2d3e4f5a6b7d',
            tracestate: 'ot=th:8',
            // rv must not be generated
            expectedTracestate: (t, s) => `in=${t};${s};pr:4;ty:1,ot=th:8`,
            expectedSm: { s: 1, th: THRESHOLD_50, p: 4 }
          }));
      });
    });

    // ---------------------------------------------------------------------------------------------------------------
    // Scenario 3: Instana -> OpenTelemetry -> Instana
    // ---------------------------------------------------------------------------------------------------------------

    describe('Scenario 3: Instana -> OpenTelemetry -> Instana', () => {
      registerSuite({ title: 'a trace from another service without sampling configured', env: {} }, getControls => {
        it('service C: pr and ty of Instana are reused', async () => {
          const traceId = '1a2b3c4d5e6f7a8b';
          const w3cTraceId = '1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d';
          const parentId = '2b3c4d5e6f7a8b9c';
          const propagated = await sendDownstream(getControls, {
            'X-INSTANA-T': traceId,
            'X-INSTANA-S': parentId,
            'X-INSTANA-L': '1',
            traceparent: `00-${w3cTraceId}-${parentId}-01`,
            tracestate: `in=${traceId};${parentId};pr:14;ty:1,ot=th:8`
          });
          expectTraced(propagated, {
            traceId,
            w3cTraceId,
            flags: '01',
            tracestate: exitSpanId => `in=${traceId};${exitSpanId};pr:14;ty:1,ot=th:8`
          });

          const span = await expectContinuedEntrySpan(parentId);
          expect(span.sm).to.deep.equal({ s: 1, th: THRESHOLD_50, p: 14 });
        });
      });
    });

    // ---------------------------------------------------------------------------------------------------------------
    // Scenario 4: OpenTelemetry -> Instana -> OpenTelemetry
    // ---------------------------------------------------------------------------------------------------------------

    describe('Scenario 4: OpenTelemetry -> Instana -> OpenTelemetry', () => {
      registerSuite({ title: 'a trace from another service without sampling configured', env: {} }, getControls => {
        it('ot (rv and th) is forwarded unchanged', () =>
          expectSampledTraceContinued(getControls, {
            traceId: '4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a',
            parentId: '4d5e6f7a8b9c0d1e',
            tracestate: 'ot=rv:d9f1a3b5c7e9f1;th:8',
            expectedTracestate: (t, s) => `in=${t};${s};pr:4;ty:1,ot=rv:d9f1a3b5c7e9f1;th:8`,
            expectedSm: { s: 1, th: THRESHOLD_50, p: 4 }
          }));
      });
    });

    // ---------------------------------------------------------------------------------------------------------------
    // Scenario 5: multiple Instana services
    // ---------------------------------------------------------------------------------------------------------------

    describe('Scenario 5: multiple Instana services', () => {
      registerSuite({ title: 'a trace from another service without sampling configured', env: {} }, getControls => {
        it('multiple Instana services keep pr, ty and ot, and every span has span.sm', async () => {
          const traceId = '6f7a8b9c0d1e2f3a';
          const w3cTraceId = '6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c';
          const parentId = '6f7a8b9c0d1e2f3a';
          const tracestate = exitSpanId => `in=${traceId};${exitSpanId};pr:14;ty:1,ot=th:8`;

          // service B
          const propagatedByB = await sendDownstream(getControls, {
            'X-INSTANA-T': traceId,
            'X-INSTANA-S': parentId,
            'X-INSTANA-L': '1',
            traceparent: `00-${w3cTraceId}-${parentId}-01`,
            tracestate: tracestate(parentId)
          });
          expectTraced(propagatedByB, { traceId, w3cTraceId, flags: '01', tracestate });
          expect((await expectContinuedEntrySpan(parentId)).sm).to.deep.equal({ s: 1, th: THRESHOLD_50, p: 14 });
          expect((await expectExitSpan(propagatedByB['x-instana-s'])).sm).to.deep.equal({
            s: 1,
            th: THRESHOLD_50,
            p: 14
          });

          // service C receives what service B has propagated
          const exitSpanIdOfB = propagatedByB['x-instana-s'];
          const propagatedByC = await sendDownstream(getControls, {
            'X-INSTANA-T': propagatedByB['x-instana-t'],
            'X-INSTANA-S': exitSpanIdOfB,
            'X-INSTANA-L': propagatedByB['x-instana-l'],
            traceparent: propagatedByB.traceparent,
            tracestate: propagatedByB.tracestate
          });
          expectTraced(propagatedByC, { traceId, w3cTraceId, flags: '01', tracestate });
          expect((await expectContinuedEntrySpan(exitSpanIdOfB)).sm).to.deep.equal({ s: 1, th: THRESHOLD_50, p: 14 });
        });
      });
    });

    // ---------------------------------------------------------------------------------------------------------------
    // Scenario 6: Instana decides not to sample, the trace context is still propagated
    // ---------------------------------------------------------------------------------------------------------------

    describe('Scenario 6: Instana decides not to sample', () => {
      function registerServiceATests(getControls) {
        it('service A: must propagate the decision of every new trace consistently and describe sampled traces', async () => {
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
              // The trace context is propagated although the trace is not sampled, X-INSTANA-T and X-INSTANA-S are
              // sent, in has pr and ty, and ot has th, like for a sampled trace.
              expect(propagated['x-instana-l']).to.equal('0');
              const traceId = propagated['x-instana-t'];
              const spanId = propagated['x-instana-s'];
              expect(traceId).to.match(/^[0-9a-f]{16}$/);
              expect(spanId).to.match(/^[0-9a-f]{16}$/);
              expect(propagated.traceparent).to.match(new RegExp(`^00-[0-9a-f]{32}-${spanId}-02$`));
              expect(propagated.tracestate).to.equal(`in=${traceId};${spanId};pr:4;ty:1,ot=th:8`);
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

      registerSuite(
        { title: 'with a sampling rate of 50%', env: { INSTANA_TEST_SAMPLING_RATE: '50' } },
        registerServiceATests
      );

      registerSuite(
        {
          title: 'with a sampling rate of 50% (HTTP/2 server)',
          env: { INSTANA_TEST_SAMPLING_RATE: '50' },
          http2: true
        },
        registerServiceATests
      );

      registerSuite({ title: 'a trace from another service without sampling configured', env: {} }, getControls => {
        it('service B: must respect an upstream Instana decision not to sample', async () => {
          const traceId = '8a9b0c1d2e3f4a5b';
          const w3cTraceId = '8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d';
          const tracestate = `in=${traceId};${traceId};pr:14;ty:1,ot=th:8`;
          const propagated = await sendDownstream(getControls, {
            'X-INSTANA-T': traceId,
            'X-INSTANA-S': traceId,
            'X-INSTANA-L': '0',
            traceparent: `00-${w3cTraceId}-${traceId}-00`,
            tracestate
          });
          expect(propagated['x-instana-l']).to.equal('0');
          expect(propagated.traceparent).to.equal(`00-${w3cTraceId}-${traceId}-00`);
          expect(propagated.tracestate).to.equal(tracestate);
          await expectNoContinuedEntrySpan(traceId);
        });
      });
    });

    // ---------------------------------------------------------------------------------------------------------------
    // Scenario 7: OpenTelemetry decides not to sample
    // ---------------------------------------------------------------------------------------------------------------

    describe('Scenario 7: OpenTelemetry decides not to sample', () => {
      // The upstream service has not sampled the trace: nothing is traced, but the context is propagated.
      async function expectUnsampledTraceContinued(getControls, { traceId, parentId, tracestate }) {
        const propagated = await sendDownstream(getControls, {
          traceparent: `00-${traceId}-${parentId}-00`,
          tracestate
        });
        expect(propagated['x-instana-l']).to.equal('0');
        expect(propagated['x-instana-t']).to.equal(instanaTraceId(traceId));
        const spanId = propagated['x-instana-s'];
        expect(spanId).to.match(/^[0-9a-f]{16}$/);
        expect(propagated.traceparent).to.equal(`00-${traceId}-${spanId}-00`);
        // in with the default pr:4;ty:1 is added, even though the trace is not sampled, ot is forwarded unchanged.
        expect(propagated.tracestate).to.equal(`in=${instanaTraceId(traceId)};${spanId};pr:4;ty:1,${tracestate}`);
        await expectNoContinuedEntrySpan(parentId);
      }

      registerSuite({ title: 'a trace from another service without sampling configured', env: {} }, getControls => {
        it('must respect an upstream unsampled decision: no span, ot forwarded unchanged', async () => {
          const traceId = '0af7651916cd43dd8448eb211c80319c';
          const parentId = 'b7ad6b7169203331';
          const propagated = await sendDownstream(getControls, {
            traceparent: `00-${traceId}-${parentId}-00`,
            tracestate: 'ot=th:8,rojo=00f067aa0ba902b7'
          });
          expect(propagated['x-instana-l']).to.equal('0');
          expect(propagated.traceparent).to.match(/-0[02]$/);
          expect(propagated.tracestate).to.include('ot=th:8');

          await expectNoContinuedEntrySpan(parentId);
        });

        it('case A: OpenTelemetry decides not to sample, with rv', () =>
          expectUnsampledTraceContinued(getControls, {
            traceId: '9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d',
            parentId: '9a8b7c6d5e4f3a2b',
            tracestate: 'ot=rv:2a3b4c5d6e7f8a;th:8'
          }));

        it('case B: OpenTelemetry decides not to sample, without rv', () =>
          expectUnsampledTraceContinued(getControls, {
            traceId: '9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4e',
            parentId: '9a8b7c6d5e4f3a2c',
            tracestate: 'ot=th:8'
          }));
      });
    });

    // ---------------------------------------------------------------------------------------------------------------
    // Scenario 8: the sampling decision of OpenTelemetry wins over the locally configured rate
    // ---------------------------------------------------------------------------------------------------------------

    describe('Scenario 8: the local rate is not applied to an upstream decision', () => {
      registerSuite(
        { title: 'with a sampling rate of 25%', env: { INSTANA_TEST_SAMPLING_RATE: '25' } },
        getControls => {
          it('case A: must respect the sampled decision of OpenTelemetry, the local rate is not applied', async () => {
            const traceId = '7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f';
            const parentId = '7c8d9e0f1a2b3c4d';
            const propagated = await sendDownstream(getControls, {
              traceparent: `00-${traceId}-${parentId}-01`,
              tracestate: 'ot=rv:b5c7d9e1f3a5b7;th:8'
            });
            expectTraced(propagated, {
              traceId: traceId.slice(-16),
              w3cTraceId: traceId,
              flags: '01',
              // th is still 8 (50%) and not c (25%), and ot (including rv) is forwarded unchanged.
              tracestate: exitSpanId => `in=${traceId.slice(-16)};${exitSpanId};pr:4;ty:1,ot=rv:b5c7d9e1f3a5b7;th:8`
            });

            const span = await expectContinuedEntrySpan(parentId);
            expect(span.sm).to.deep.equal({ s: 1, th: THRESHOLD_50, p: 4 });
          });

          it('case A (unsampled): must respect the unsampled decision of OpenTelemetry, the local rate is not applied', async () => {
            const parentId = '7c8d9e0f1a2b3c4e';
            for (let i = 0; i < 20; i++) {
              // eslint-disable-next-line no-await-in-loop
              const propagated = await sendDownstream(getControls, {
                traceparent: `00-7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f-${parentId}-00`,
                tracestate: 'ot=th:8'
              });
              expect(propagated['x-instana-l']).to.equal('0');
            }
            await expectNoContinuedEntrySpan(parentId);
          });
        }
      );
    });

    // ---------------------------------------------------------------------------------------------------------------
    // Scenario 9: X-INSTANA-L versus the sampled flag of traceparent
    // ---------------------------------------------------------------------------------------------------------------

    describe('Scenario 9: X-INSTANA-L versus the sampled flag of traceparent', () => {
      registerSuite({ title: 'a trace from another service without sampling configured', env: {} }, getControls => {
        it('case A: X-INSTANA-L: 0 wins over a sampled traceparent', async () => {
          const traceId = '1a2b3c4d5e6f7a8b';
          const w3cTraceId = '1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d';
          const tracestate = `in=${traceId};${traceId};pr:14;ty:1,ot=th:8`;
          const propagated = await sendDownstream(getControls, {
            'X-INSTANA-T': traceId,
            'X-INSTANA-S': traceId,
            'X-INSTANA-L': '0',
            traceparent: `00-${w3cTraceId}-${traceId}-01`,
            tracestate
          });
          expect(propagated['x-instana-l']).to.equal('0');
          // X-INSTANA-T and X-INSTANA-S are not propagated when tracing is suppressed.
          expect(propagated['x-instana-t']).to.not.exist;
          // The sampled flag changes 01 -> 00, hence a new parent ID is generated.
          expect(propagated.traceparent).to.match(new RegExp(`^00-${w3cTraceId}-[0-9a-f]{16}-00$`));
          expect(propagated.traceparent.split('-')[2]).to.not.equal(traceId);
          expect(propagated.tracestate).to.equal(tracestate);
          await expectNoContinuedEntrySpan(traceId);
        });

        it('case B: X-INSTANA-L: 1 wins over an unsampled traceparent', async () => {
          const traceId = '3c4d5e6f7a8b9c0d';
          const w3cTraceId = '3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f';
          const propagated = await sendDownstream(getControls, {
            'X-INSTANA-T': traceId,
            'X-INSTANA-S': traceId,
            'X-INSTANA-L': '1',
            traceparent: `00-${w3cTraceId}-${traceId}-00`,
            tracestate: `in=${traceId};${traceId};pr:14;ty:1,ot=th:8`
          });
          // The sampled flag changes 00 -> 01 and the new parent ID is the ID of the exit span.
          expectTraced(propagated, {
            traceId,
            w3cTraceId,
            flags: '01',
            tracestate: exitSpanId => `in=${traceId};${exitSpanId};pr:14;ty:1,ot=th:8`
          });

          const span = await expectContinuedEntrySpan(traceId);
          expect(span.sm).to.deep.equal({ s: 1, th: THRESHOLD_50, p: 14 });
        });

        it('case C: without X-INSTANA-L the sampled flag of traceparent is used', () =>
          expectSampledTraceContinued(getControls, {
            traceId: '5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b',
            parentId: '5e6f7a8b9c0d1e2f',
            tracestate: 'ot=th:c',
            expectedTracestate: (t, s) => `in=${t};${s};pr:4;ty:1,ot=th:c`,
            expectedSm: { s: 1, th: THRESHOLD_25, p: 4 }
          }));
      });
    });

    // ---------------------------------------------------------------------------------------------------------------
    // Scenario 10: legacy Instana headers, corrupted in key-value pair, invalid sampling rate
    // ---------------------------------------------------------------------------------------------------------------

    describe('Scenario 10: legacy headers, corrupted tracestate and invalid sampling rates', () => {
      registerSuite({ title: 'a trace from another service without sampling configured', env: {} }, getControls => {
        it('case A: legacy Instana headers without sampling metadata have no span.sm', async () => {
          const traceId = '9b0c1d2e3f4a5b6c';
          const propagated = await sendDownstream(getControls, {
            'X-INSTANA-T': traceId,
            'X-INSTANA-S': traceId,
            'X-INSTANA-L': '1'
          });
          expect(propagated['x-instana-l']).to.equal('1');
          expect(propagated['x-instana-t']).to.equal(traceId);
          const exitSpanId = propagated['x-instana-s'];
          expect(propagated.traceparent).to.match(new RegExp(`^00-0000000000000000${traceId}-${exitSpanId}-0[13]$`));
          expect(propagated.tracestate).to.equal(`in=${traceId};${exitSpanId}`);

          const span = await expectContinuedEntrySpan(traceId);
          expect(span.sm).to.not.exist;
        });

        it('case B: a corrupted in key-value pair is treated as pr and ty missing', () =>
          expectSampledTraceContinued(getControls, {
            traceId: '0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f',
            parentId: '0c1d2e3f4a5b6c7d',
            tracestate: 'in=0c1d2e3f4a5b6c7d;0c1d2e3f4a5b6c7d;pr:invalid,ot=rv:a1b2c3d4e5f6a7;th:8',
            expectedTracestate: (t, s) => `in=${t};${s};pr:4;ty:1,ot=rv:a1b2c3d4e5f6a7;th:8`,
            expectedSm: { s: 1, th: THRESHOLD_50, p: 4 }
          }));
      });

      registerSuite({ title: 'with a sampling rate of 0%', env: { INSTANA_TEST_SAMPLING_RATE: '0' } }, getControls =>
        // 0 is not a valid rate (valid: integer 1-100). The sampling config is rejected and tracing behaves as if no
        // sampling was configured, so every request is traced.
        registerDistributionTest(getControls, entrySpanCount => expect(entrySpanCount).to.equal(REQUESTS))
      );

      registerSuite(
        { title: 'with a sampling rate of 200%', env: { INSTANA_TEST_SAMPLING_RATE: '200' } },
        getControls => {
          // 200 is not a valid rate (valid: integer 1-100). The sampling config is rejected and tracing behaves as if no
          // sampling was configured, so every request is traced.
          registerDistributionTest(getControls, entrySpanCount => expect(entrySpanCount).to.equal(REQUESTS));

          it('case C: an invalid rate falls back to 100% sampling without sampling metadata', async () => {
            const propagated = await getControls().sendRequest({ method: 'GET', path: '/downstream' });
            expect(propagated['x-instana-l']).to.equal('1');
            expect(propagated.traceparent).to.match(/^00-[0-9a-f]{32}-[0-9a-f]{16}-0[13]$/);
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

    // ---------------------------------------------------------------------------------------------------------------
    // Scenario 11: a sampling rate of 100% does not add any sampling metadata
    // ---------------------------------------------------------------------------------------------------------------

    describe('Scenario 11: a sampling rate of 100%', () => {
      registerSuite(
        { title: 'with a sampling rate of 100%', env: { INSTANA_TEST_SAMPLING_RATE: '100' } },
        getControls => {
          registerDistributionTest(getControls, entrySpanCount => expect(entrySpanCount).to.equal(REQUESTS));

          it('service A: must sample every trace without any sampling metadata', async () => {
            const propagated = await getControls().sendRequest({ method: 'GET', path: '/downstream' });
            expect(propagated['x-instana-l']).to.equal('1');
            expect(propagated.traceparent).to.match(/^00-[0-9a-f]{32}-[0-9a-f]{16}-0[13]$/);
            // No ot (th), no pr, no ty in tracestate.
            expect(propagated.tracestate).to.match(/^in=[0-9a-f]+;[0-9a-f]{16}$/);

            await retry(async () => {
              const spans = await getEntrySpans();
              expect(spans).to.have.lengthOf(1);
              // No span.sm for the backend.
              expect(spans[0].sm).to.not.exist;
            });
          });

          it('service B: must continue a trace without sampling metadata', async () => {
            const traceId = 'abc123abc123abc1';
            const parentId = 'def456def456def4';
            const propagated = await sendDownstream(getControls, {
              'X-INSTANA-T': traceId,
              'X-INSTANA-S': parentId,
              'X-INSTANA-L': '1',
              traceparent: `00-0000000000000000${traceId}-${parentId}-01`,
              tracestate: `in=${traceId};${parentId}`
            });
            expectTraced(propagated, {
              traceId,
              w3cTraceId: `0000000000000000${traceId}`,
              flags: '01',
              tracestate: exitSpanId => `in=${traceId};${exitSpanId}`
            });

            const span = await expectContinuedEntrySpan(parentId);
            expect(span.sm).to.not.exist;
          });
        }
      );
    });

    // ---------------------------------------------------------------------------------------------------------------
    // Scenario 12: PID scoped configuration
    // ---------------------------------------------------------------------------------------------------------------

    describe('Scenario 12: PID scoped configuration', () => {
      registerSuite(
        {
          title: 'with a sampling threshold of 50% and a precision of 4',
          env: { INSTANA_TEST_SAMPLING_THRESHOLD: THRESHOLD_50, INSTANA_TEST_SAMPLING_PRECISION: '4' }
        },
        getControls => {
          // The PID scoped configuration is resolved by the agent, the tracer only receives the sampling object (type,
          // threshold, precision) and "processes it exactly like in scenario 1".
          it('a threshold-based configuration is processed like in scenario 1', async () => {
            const propagated = await sendUntilSampled(getControls);
            const traceId = propagated['x-instana-t'];
            const exitSpanId = propagated['x-instana-s'];
            expect(propagated.tracestate).to.equal(`in=${traceId};${exitSpanId};pr:4;ty:1,ot=th:8`);

            const span = await retry(async () => {
              const spans = (await getEntrySpans()).filter(entrySpan => entrySpan.t === traceId);
              expect(spans).to.have.lengthOf(1);
              return spans[0];
            });
            expect(span.sm).to.deep.equal({ s: 1, th: THRESHOLD_50, p: 4 });
          });
        }
      );
    });

    // ---------------------------------------------------------------------------------------------------------------
    // Scenario 13: disable-w3c-sampled-flag-inheritance (not implemented)
    // ---------------------------------------------------------------------------------------------------------------

    describe.skip('Scenario 13: disable-w3c-sampled-flag-inheritance', () => {
      registerSuite(
        {
          title: 'with disable-w3c-sampled-flag-inheritance and a sampling rate of 25%',
          env: { INSTANA_TRACING_DISABLE_W3C_SAMPLED_FLAG_INHERITANCE: 'true', INSTANA_TEST_SAMPLING_RATE: '25' }
        },
        getControls => {
          it('case A: traces a request with an unsampled traceparent, th is removed from ot', async () => {
            const traceId = '9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d';
            const parentId = '9a8b7c6d5e4f3a2b';
            const propagated = await sendDownstream(getControls, {
              traceparent: `00-${traceId}-${parentId}-00`,
              tracestate: 'ot=th:8'
            });
            // The sampled flag changes 00 -> 01, the new parent ID is the ID of the exit span. No ot, because th is the
            // only field in it, and no pr and ty.
            expectTraced(propagated, {
              traceId: '1c0d9e8f7a6b5c4d',
              w3cTraceId: traceId,
              flags: '01',
              tracestate: exitSpanId => `in=1c0d9e8f7a6b5c4d;${exitSpanId}`
            });

            const span = await expectContinuedEntrySpan(parentId);
            expect(span.tp).to.equal(true);
            expect(span.lt).to.equal(traceId);
            expect(span.sm).to.not.exist;
          });

          it('case B: th is removed from ot, rv and the other entries are kept', async () => {
            const traceId = '9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4e';
            const parentId = '9a8b7c6d5e4f3a2c';
            const propagated = await sendDownstream(getControls, {
              traceparent: `00-${traceId}-${parentId}-01`,
              tracestate: 'congo=t61rcWkgMzE,ot=th:8;rv:a3c5f79bd3e2f1;x:y,rojo=00f067aa0ba902b7'
            });
            expectTraced(propagated, {
              traceId: '1c0d9e8f7a6b5c4e',
              w3cTraceId: traceId,
              flags: '01',
              tracestate: exitSpanId =>
                `in=1c0d9e8f7a6b5c4e;${exitSpanId},ot=rv:a3c5f79bd3e2f1;x:y,congo=t61rcWkgMzE,rojo=00f067aa0ba902b7`
            });

            const span = await expectContinuedEntrySpan(parentId);
            expect(span.sm).to.not.exist;
          });

          it('case C: X-INSTANA-L: 0 is still honored', async () => {
            const traceparent = '00-9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d-9a8b7c6d5e4f3a2b-00';
            const propagated = await sendDownstream(getControls, { 'X-INSTANA-L': '0', traceparent });
            expect(propagated['x-instana-l']).to.equal('0');
            expect(propagated.traceparent).to.equal(traceparent);
            await expectNoContinuedEntrySpan('9a8b7c6d5e4f3a2b');
          });

          it('case D: a new trace is traced although a sampling rate is configured', async () => {
            // With a rate of 25%, 20 of 20 traces are traced with a probability of 0.25^20, if the rate is applied.
            for (let i = 0; i < 20; i++) {
              // eslint-disable-next-line no-await-in-loop
              const propagated = await getControls().sendRequest({ method: 'GET', path: '/downstream' });
              expect(propagated['x-instana-l']).to.equal('1');
              expect(propagated.traceparent).to.match(
                new RegExp(`^00-[0-9a-f]{32}-${propagated['x-instana-s']}-0[13]$`)
              );
              // No ot, pr or ty, no rv and th are generated.
              expect(propagated.tracestate).to.equal(`in=${propagated['x-instana-t']};${propagated['x-instana-s']}`);
            }

            await retry(async () => {
              const spans = await getEntrySpans();
              expect(spans).to.have.lengthOf(20);
              spans.forEach(span => expect(span.sm).to.not.exist);
            });
          });

          it('case E: a configured rate and an unsampled traceparent, the request is traced', async () => {
            const traceId = '7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f';
            const parentId = '7c8d9e0f1a2b3c4d';
            const propagated = await sendDownstream(getControls, {
              traceparent: `00-${traceId}-${parentId}-00`,
              tracestate: 'ot=th:8'
            });
            expectTraced(propagated, {
              traceId: '5e6f7a8b9c0d1e2f',
              w3cTraceId: traceId,
              flags: '01',
              // Neither th, pr nor ty is created or forwarded.
              tracestate: exitSpanId => `in=5e6f7a8b9c0d1e2f;${exitSpanId}`
            });

            const span = await expectContinuedEntrySpan(parentId);
            expect(span.sm).to.not.exist;
          });
        }
      );
    });
  });
};
