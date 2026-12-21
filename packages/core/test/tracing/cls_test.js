/*
 * (c) Copyright IBM Corp. 2021
 * (c) Copyright Instana Inc. and contributors 2017
 */

'use strict';

const proxyquire = require('proxyquire');
const expect = require('chai').expect;
const testUtils = require('../test_util');
const constants = require('../../src/tracing/constants');

describe('tracing/cls', () => {
  let cls;

  beforeEach(() => {
    // reload to clear vars
    cls = proxyquire('../../src/tracing/cls', {});
    cls.init({ logger: testUtils.createFakeLogger() });
  });

  it('must not have an active context initially', () => {
    expect(cls.getCurrentSpan()).to.equal(undefined);
  });

  it('must initialize a new valid span', () => {
    cls.ns.run(() => {
      const span = cls.startSpan({
        spanName: 'cls-test-run',
        kind: constants.EXIT
      });
      expect(span).to.be.an('object');
      expect(span.n).to.equal('cls-test-run');
      expect(span.t).to.be.a('string');
      expect(span.s).to.be.a('string');
      expect(span.k).to.equal(constants.EXIT);
      expect(span.async).to.not.exist;
      expect(span.error).to.not.exist;
      expect(span.ec).to.equal(0);
      expect(span.ts).to.be.a('number');
      expect(span.d).to.equal(0);
      expect(span.stack).to.deep.equal([]);
      expect(span.data).to.be.an('object');
      expect(Object.keys(span.data)).to.have.lengthOf(0);
    });
  });

  it('can create spans without config, identity provider, name and direction in a pinch', () => {
    cls.init({ logger: testUtils.createFakeLogger() });
    cls.ns.run(() => {
      const span = cls.startSpan();
      expect(span).to.be.an('object');
      expect(span.t).to.be.a('string');
      expect(span.s).to.be.a('string');
      expect(span.k).to.equal(2);
      expect(span.async).to.not.exist;
      expect(span.error).to.not.exist;
      expect(span.ec).to.equal(0);
      expect(span.ts).to.be.a('number');
      expect(span.d).to.equal(0);
      expect(span.stack).to.deep.equal([]);
      expect(span.data).to.be.an('object');
      expect(Object.keys(span.data)).to.have.lengthOf(0);
    });
  });

  it('must not set span.f without process identity provider', () => {
    cls.ns.run(() => {
      const newSpan = cls.startSpan({
        spanName: 'cls-test-run',
        kind: constants.EXIT
      });

      expect(newSpan).to.not.have.property('f');
    });
  });

  it('must not set span.f if process identity provider does not support getFrom', () => {
    cls.init({ logger: testUtils.createFakeLogger() }, {});
    cls.ns.run(() => {
      const newSpan = cls.startSpan({
        spanName: 'cls-test-run',
        kind: constants.EXIT
      });

      expect(newSpan).to.not.have.property('f');
    });
  });

  it('must use process identity provider', () => {
    cls.init(
      { logger: testUtils.createFakeLogger() },
      {
        getFrom: function () {
          return {
            e: String(process.pid),
            h: undefined
          };
        }
      }
    );
    cls.ns.run(() => {
      const newSpan = cls.startSpan({
        spanName: 'cls-test-run',
        kind: constants.EXIT
      });

      expect(newSpan.f).to.deep.equal({
        e: String(process.pid),
        h: undefined
      });
    });
  });

  it('new spans must inherit from current span IDs', () => {
    let parentSpan;
    let newSpan;

    cls.ns.run(() => {
      parentSpan = cls.startSpan({
        spanName: 'Mr-Brady',
        kind: constants.ENTRY
      });
      newSpan = cls.startSpan({
        spanName: 'Peter-Brady',
        kind: constants.EXIT
      });
    });
    expect(newSpan.t).to.equal(parentSpan.t);
    expect(newSpan.p).to.equal(parentSpan.s);
  });

  it('must pass trace suppression configuration across spans', () => {
    cls.ns.run(() => {
      cls.setTracingLevel('0');
      expect(cls.tracingSuppressed()).to.equal(true);
      cls.startSpan({
        spanName: 'Antonio-Andolini',
        kind: constants.ENTRY
      });
      expect(cls.tracingSuppressed()).to.equal(true);

      cls.startSpan({
        spanName: 'Vito-Corleone',
        kind: constants.EXIT
      });
      expect(cls.tracingSuppressed()).to.equal(true);

      cls.startSpan({
        spanName: 'Michael-Corleone',
        kind: constants.EXIT
      });
      expect(cls.tracingSuppressed()).to.equal(true);

      cls.ns.run(() => {
        cls.setTracingLevel('1');
        expect(cls.tracingSuppressed()).to.equal(false);

        cls.startSpan({
          spanName: 'Antonio-Andolini',
          kind: constants.EXIT
        });
        expect(cls.tracingSuppressed()).to.equal(false);

        cls.startSpan({
          spanName: 'Vito-Corleone',
          kind: constants.EXIT
        });
        expect(cls.tracingSuppressed()).to.equal(false);

        cls.startSpan({
          spanName: 'Michael-Corleone',
          kind: constants.EXIT
        });
        expect(cls.tracingSuppressed()).to.equal(false);

        cls.ns.run(() => {
          cls.setTracingLevel('0');
          expect(cls.tracingSuppressed()).to.equal(true);

          cls.startSpan({
            spanName: 'Antonio-Andolini',
            kind: constants.EXIT
          });
          expect(cls.tracingSuppressed()).to.equal(true);

          cls.startSpan({
            spanName: 'Vito-Corleone',
            kind: constants.EXIT
          });
          expect(cls.tracingSuppressed()).to.equal(true);

          cls.startSpan({
            spanName: 'Michael-Corleone',
            kind: constants.EXIT
          });
          expect(cls.tracingSuppressed()).to.equal(true);

          cls.ns.run(() => {
            expect(cls.tracingSuppressed()).to.equal(true);

            cls.startSpan({
              spanName: 'Antonio-Andolini',
              kind: constants.EXIT
            });
            expect(cls.tracingSuppressed()).to.equal(true);

            cls.startSpan({
              spanName: 'Vito-Corleone',
              kind: constants.EXIT
            });
            expect(cls.tracingSuppressed()).to.equal(true);

            cls.startSpan({
              spanName: 'Michael-Corleone',
              kind: constants.EXIT
            });
            expect(cls.tracingSuppressed()).to.equal(true);
          });
        });
      });
    });
  });

  it('new spans must have direction set', () => {
    let entrySpan;
    let exitSpan;
    let intermediateSpan;

    cls.ns.run(() => {
      entrySpan = cls.startSpan({
        spanName: 'node.http.server',
        kind: constants.ENTRY
      });
      exitSpan = cls.startSpan({
        spanName: 'mongo',
        kind: constants.EXIT
      });
      intermediateSpan = cls.startSpan({
        spanName: 'intermediate',
        kind: constants.INTERMEDIATE
      });
    });

    expect(entrySpan.k).to.equal(constants.ENTRY);
    expect(constants.isEntrySpan(entrySpan)).to.equal(true);
    expect(constants.isExitSpan(entrySpan)).to.equal(false);
    expect(constants.isIntermediateSpan(entrySpan)).to.equal(false);

    expect(exitSpan.k).to.equal(constants.EXIT);
    expect(constants.isEntrySpan(exitSpan)).to.equal(false);
    expect(constants.isExitSpan(exitSpan)).to.equal(true);
    expect(constants.isIntermediateSpan(exitSpan)).to.equal(false);

    expect(intermediateSpan.k).to.equal(constants.INTERMEDIATE);
    expect(constants.isEntrySpan(intermediateSpan)).to.equal(false);
    expect(constants.isExitSpan(intermediateSpan)).to.equal(false);
    expect(constants.isIntermediateSpan(intermediateSpan)).to.equal(true);
  });

  it('new spans need to have an empty data object', () => {
    cls.init({ logger: testUtils.createFakeLogger() }, {});
    cls.ns.run(() => {
      const span = cls.startSpan({
        spanName: 'something.something',
        kind: constants.ENTRY
      });
      expect(span.data).to.be.an('object');
      expect(Object.keys(span.data)).to.have.lengthOf(0);
      expect(span.data.service).to.not.exist;
    });
  });

  it('must use the configured service name', () => {
    cls.init({ serviceName: 'Forsvarets Efterretningstjeneste', logger: testUtils.createFakeLogger() }, {});
    cls.ns.run(() => {
      const span = cls.startSpan({
        spanName: 'something.something',
        kind: constants.ENTRY
      });
      expect(span.data.service).to.equal('Forsvarets Efterretningstjeneste');
    });
  });

  it('must clean up span data from contexts once the span has been transmitted', () => {
    cls.ns.run(context => {
      expect(context[cls.currentEntrySpanKey]).to.equal(undefined);
      expect(context[cls.currentSpanKey]).to.equal(undefined);

      const span = cls.startSpan({
        spanName: 'node.http.server',
        kind: constants.ENTRY
      });
      expect(context[cls.currentEntrySpanKey]).to.equal(span);
      expect(context[cls.currentSpanKey]).to.equal(span);

      span.cleanup();

      expect(context[cls.currentEntrySpanKey]).to.equal(undefined);
      expect(context[cls.currentSpanKey]).to.equal(undefined);
    });
  });

  it('must allow an exit span without a parent span', () => {
    cls.ns.run(() => {
      cls.setTracingLevel('1');
      cls.init({
        tracing: {
          allowRootExitSpan: true
        }
      });

      cls.startSpan({
        spanName: 'Vito-Corleone',
        kind: constants.ENTRY
      });

      expect(cls.skipExitTracing()).to.equal(false);
    });
  });

  it('must skip an exit span without a parent span', () => {
    cls.ns.run(() => {
      cls.setTracingLevel('1');
      cls.init({
        tracing: {
          allowRootExitSpan: false
        }
      });

      expect(cls.skipExitTracing()).to.equal(true);

      cls.startSpan({
        spanName: 'Antonio-Andolini',
        kind: constants.EXIT
      });
      expect(cls.skipExitTracing()).to.equal(true);
    });
  });

  it('must store reduced backup of span data on cleanup', () => {
    cls.ns.run(context => {
      expect(context[cls.currentEntrySpanKey]).to.equal(undefined);
      expect(context[cls.currentSpanKey]).to.equal(undefined);

      const span = cls.startSpan({
        spanName: 'node.http.server',
        kind: constants.ENTRY
      });
      span.data.much = 'data';
      span.stack = ['a', 'b', 'c'];
      expect(context[cls.currentEntrySpanKey]).to.equal(span);
      expect(context[cls.currentSpanKey]).to.equal(span);

      span.cleanup();

      const reducedSpan = context[cls.reducedSpanKey];

      expect(Object.keys(reducedSpan)).to.have.lengthOf(5);
      expect(reducedSpan.n).to.equal(span.n);
      expect(reducedSpan.t).to.equal(span.t);
      expect(reducedSpan.s).to.equal(span.s);
      expect(reducedSpan.p).to.equal(span.p);
      expect(reducedSpan.k).to.equal(span.k);
      expect(reducedSpan.data).to.not.exist;
      expect(reducedSpan.stack).to.not.exist;
    });
  });
  it('should return the span with correct data when span data is provided', () => {
    cls.ns.run(() => {
      const span = cls.startSpan({
        spanName: 'redis',
        kind: constants.EXIT,
        spanData: {
          redis: {
            operation: 'get',
            connection: 'http://localhost'
          }
        }
      });
      expect(span).to.be.an('object');
      expect(span.n).to.equal('redis');
      expect(span.t).to.be.a('string');
      expect(span.s).to.be.a('string');
      expect(span.k).to.equal(constants.EXIT);
      expect(span.error).to.not.exist;
      expect(span.ec).to.equal(0);
      expect(span.ts).to.be.a('number');
      expect(span.d).to.equal(0);
      expect(span.stack).to.deep.equal([]);
      expect(span.data).to.be.an('object');
      expect(Object.keys(span.data)).to.have.lengthOf(1);
      expect(span.data.redis).to.be.exist;
      expect(span.data.redis.operation).to.equal('get');
      expect(span.data.redis.connection).to.equal('http://localhost');
    });
  });

  describe('sampling', () => {
    const samplingUtil = require('../../src/tracing/samplingUtil');
    const w3c = require('../../src/tracing/w3c_trace_context');

    const threshold50 = '36028797018963968'; // 0x80000000000000
    // rv is the last 14 hex digits of the trace ID; with a 50% threshold, 0x90... is sampled and 0x10... is not.
    const sampledTraceId = 'aa90000000000000';
    const unsampledTraceId = 'aa10000000000000';
    const entrySpanAttributes = traceId => ({
      spanName: 'node.http.server',
      kind: constants.ENTRY,
      traceId
    });

    function configureSampling(sampling) {
      samplingUtil.init({ tracing: { sampling } });
    }

    function rateConfig50() {
      return { rate: 50, type: 1, threshold: threshold50, precision: 4 };
    }

    beforeEach(() => {
      w3c.init({ logger: testUtils.createFakeLogger() });
    });

    afterEach(() => {
      configureSampling(undefined);
    });

    describe('a new trace that starts at this tracer', () => {
      it('must not touch spans and the trace context when sampling is not configured', () => {
        configureSampling(undefined);
        cls.ns.run(() => {
          const traceContext = w3c.create(unsampledTraceId, '0000000000000000', true);
          const span = cls.startSpan({ ...entrySpanAttributes(unsampledTraceId), w3cTraceContext: traceContext });
          expect(span.isIgnored).to.be.false;
          expect(span.sm).to.not.exist;
          expect(traceContext.renderTraceState()).to.equal(`in=${span.t};${span.s}`);
        });
      });

      it('must not touch spans and the trace context for a rate of 100% (threshold 0)', () => {
        configureSampling({ rate: 100, type: 1, threshold: '0', precision: 4 });
        cls.ns.run(() => {
          const traceContext = w3c.create(unsampledTraceId, '0000000000000000', true);
          const span = cls.startSpan({ ...entrySpanAttributes(unsampledTraceId), w3cTraceContext: traceContext });
          expect(span.isIgnored).to.be.false;
          expect(span.sm).to.not.exist;
          expect(traceContext.renderTraceState()).to.equal(`in=${span.t};${span.s}`);
        });
      });

      it('must sample, set span.sm and write pr, ty and ot into the trace context if rv >= threshold', () => {
        configureSampling(rateConfig50());
        cls.ns.run(() => {
          const traceContext = w3c.create(sampledTraceId, '0000000000000000', true);
          const span = cls.startSpan({ ...entrySpanAttributes(sampledTraceId), w3cTraceContext: traceContext });
          expect(span.isIgnored).to.be.false;
          expect(span.sm).to.deep.equal({ s: 1, th: threshold50, p: 4 });
          expect(traceContext.sampled).to.be.true;
          expect(traceContext.renderTraceState()).to.equal(`in=${span.t};${span.s};pr:4;ty:1,ot=th:8`);
          expect(cls.tracingLevel()).to.not.equal('0');
        });
      });

      it('must keep foreign tracestate entries when sampled', () => {
        configureSampling(rateConfig50());
        cls.ns.run(() => {
          const traceContext = w3c.parse(
            `00-0000000000000000${sampledTraceId}-b7ad6b7169203331-01`,
            'rojo=00f067aa0ba902b7'
          );
          const span = cls.startSpan({
            ...entrySpanAttributes(sampledTraceId),
            w3cTraceContext: traceContext
          });
          expect(traceContext.renderTraceState()).to.equal(
            `in=${span.t};${span.s};pr:4;ty:1,ot=th:8,rojo=00f067aa0ba902b7`
          );
        });
      });

      it('must drop the trace if rv < threshold: unsampled span, tl=0, sampled flag 0, no in and no ot', () => {
        configureSampling(rateConfig50());
        cls.ns.run(() => {
          const traceContext = w3c.create(unsampledTraceId, '0000000000000000', true);
          const span = cls.startSpan({ ...entrySpanAttributes(unsampledTraceId), w3cTraceContext: traceContext });

          expect(span.constructor.name).to.equal('InstanaUnsampledSpan');
          expect(span.isIgnored).to.be.true;
          expect(span.shouldSuppressDownstream).to.be.true;
          expect(span.t).to.equal(unsampledTraceId);
          expect(span.sm).to.not.exist;
          expect(cls.getCurrentSpan()).to.equal(span);
          expect(cls.tracingLevel()).to.equal('0');
          expect(cls.tracingSuppressed()).to.be.true;

          const unsampledTraceContext = cls.getW3cTraceContext();
          expect(unsampledTraceContext.sampled).to.be.false;
          expect(unsampledTraceContext.renderTraceParent()).to.match(/^00-[0-9a-f]{32}-[0-9a-f]{16}-02$/);
          expect(unsampledTraceContext.traceParentTraceId.endsWith(unsampledTraceId)).to.be.true;
          expect(unsampledTraceContext.hasTraceState()).to.be.false;
        });
      });

      it('must keep foreign tracestate entries but no in and no ot of the dropped trace', () => {
        configureSampling(rateConfig50());
        cls.ns.run(() => {
          const traceContext = w3c.parse(
            `00-0000000000000000${unsampledTraceId}-b7ad6b7169203331-01`,
            'rojo=00f067aa0ba902b7,congo=t61rcWkgMzE'
          );
          cls.startSpan({ ...entrySpanAttributes(unsampledTraceId), w3cTraceContext: traceContext });
          expect(cls.getW3cTraceContext().renderTraceState()).to.equal('rojo=00f067aa0ba902b7,congo=t61rcWkgMzE');
        });
      });

      it('must not be affected by INSTANA_IGNORE_ENDPOINTS_DISABLE_SUPPRESSION', () => {
        cls.init({
          logger: testUtils.createFakeLogger(),
          tracing: { ignoreEndpointsDisableSuppression: true }
        });
        configureSampling(rateConfig50());
        cls.ns.run(() => {
          const traceContext = w3c.create(unsampledTraceId, '0000000000000000', true);
          const span = cls.startSpan({ ...entrySpanAttributes(unsampledTraceId), w3cTraceContext: traceContext });
          expect(span.shouldSuppressDownstream).to.be.true;
          expect(cls.tracingLevel()).to.equal('0');
        });
      });

      it('must not sample other spans than HTTP server entry spans', () => {
        configureSampling(rateConfig50());
        cls.ns.run(() => {
          const span = cls.startSpan({
            spanName: 'kafka',
            kind: constants.ENTRY,
            traceId: unsampledTraceId
          });
          expect(span.isIgnored).to.be.false;
          expect(span.sm).to.not.exist;
        });
      });

      it('must not sample child spans again, they follow the parent and inherit span.sm', () => {
        configureSampling(rateConfig50());
        cls.ns.run(() => {
          const entry = cls.startSpan(entrySpanAttributes(sampledTraceId));
          const child = cls.startSpan({ spanName: 'node.http.server', kind: constants.ENTRY });
          expect(child.t).to.equal(entry.t);
          expect(child.isIgnored).to.be.false;
          expect(child.sm).to.deep.equal({ s: 1, th: threshold50, p: 4 });
        });
      });

      it('must add span.sm to exit and intermediate spans of a sampled trace', () => {
        configureSampling(rateConfig50());
        cls.ns.run(() => {
          const entry = cls.startSpan(entrySpanAttributes(sampledTraceId));
          const intermediate = cls.startSpan({ spanName: 'sdk', kind: constants.INTERMEDIATE });
          const exit = cls.startSpan({ spanName: 'node.http.client', kind: constants.EXIT });
          [entry, intermediate, exit].forEach(span => {
            expect(span.sm).to.deep.equal({ s: 1, th: threshold50, p: 4 });
          });
        });
      });

      it('must not add span.sm to child spans if the trace has no sampling metadata', () => {
        configureSampling(undefined);
        cls.ns.run(() => {
          cls.startSpan(entrySpanAttributes(sampledTraceId));
          const exit = cls.startSpan({ spanName: 'node.http.client', kind: constants.EXIT });
          expect(exit.sm).to.not.exist;
        });
      });

      it('must read the sampling configuration for every decision', () => {
        configureSampling(undefined);
        cls.ns.run(() => {
          expect(cls.startSpan(entrySpanAttributes(unsampledTraceId)).isIgnored).to.be.false;
        });
        configureSampling(rateConfig50());
        cls.ns.run(() => {
          expect(cls.startSpan(entrySpanAttributes(unsampledTraceId)).isIgnored).to.be.true;
        });
      });
    });

    describe('a trace that continues an upstream trace', () => {
      const upstreamParentId = 'b7ad6b7169203331';

      function startContinuedSpan(traceState, ownSampling) {
        configureSampling(ownSampling);
        const traceContext = w3c.parse(`00-0000000000000000${unsampledTraceId}-${upstreamParentId}-01`, traceState);
        const span = cls.startSpan({
          ...entrySpanAttributes(unsampledTraceId),
          parentSpanId: upstreamParentId,
          w3cTraceContext: traceContext
        });
        return { span, traceContext };
      }

      it('must never decide again, even if the local configuration would reject the trace', () => {
        cls.ns.run(() => {
          const { span } = startContinuedSpan('ot=th:8', rateConfig50());
          expect(span.isIgnored).to.be.false;
          expect(span.p).to.equal(upstreamParentId);
        });
      });

      it('must not add sm, pr, ty or ot if the upstream sent no threshold', () => {
        cls.ns.run(() => {
          const { span, traceContext } = startContinuedSpan('rojo=00f067aa0ba902b7', rateConfig50());
          expect(span.sm).to.not.exist;
          expect(traceContext.renderTraceState()).to.equal(`in=${span.t};${span.s},rojo=00f067aa0ba902b7`);
        });
      });

      it('must set sm from the incoming ot threshold and forward ot unchanged (OpenTelemetry upstream)', () => {
        cls.ns.run(() => {
          const { span, traceContext } = startContinuedSpan('rojo=00f067aa0ba902b7,ot=th:c', undefined);
          expect(span.sm).to.deep.equal({ s: 1, th: '54043195528445952', p: 4 });
          expect(traceContext.renderTraceState()).to.equal(
            `in=${span.t};${span.s};pr:4;ty:1,rojo=00f067aa0ba902b7,ot=th:c`
          );
        });
      });

      it('must add span.sm of the entry span to exit spans of a continued trace', () => {
        cls.ns.run(() => {
          const { span: entry } = startContinuedSpan('ot=th:c', undefined);
          const exit = cls.startSpan({ spanName: 'node.http.client', kind: constants.EXIT });
          expect(exit.sm).to.deep.equal(entry.sm);
          expect(exit.sm).to.deep.equal({ s: 1, th: '54043195528445952', p: 4 });
        });
      });

      it('must never generate rv', () => {
        cls.ns.run(() => {
          const { traceContext } = startContinuedSpan('ot=th:8', rateConfig50());
          expect(traceContext.renderTraceState()).to.not.contain('rv:');
        });
      });

      it('must reuse pr and ty from an upstream Instana tracer and forward ot unchanged', () => {
        cls.ns.run(() => {
          const { span, traceContext } = startContinuedSpan(
            'in=aaaaaaaaaaaaaaaa;bbbbbbbbbbbbbbbb;pr:6;ty:1,ot=th:8',
            undefined
          );
          expect(span.sm).to.deep.equal({ s: 1, th: threshold50, p: 6 });
          expect(traceContext.renderTraceState()).to.equal(`in=${span.t};${span.s};pr:6;ty:1,ot=th:8`);
        });
      });

      it('must not touch a continued trace when sampling is not configured and there is no ot', () => {
        cls.ns.run(() => {
          const { span, traceContext } = startContinuedSpan('rojo=00f067aa0ba902b7', undefined);
          expect(span.sm).to.not.exist;
          expect(traceContext.renderTraceState()).to.equal(`in=${span.t};${span.s},rojo=00f067aa0ba902b7`);
        });
      });
    });
  });
});
