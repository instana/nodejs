# Performance tests: span creation to span send

Compares the Instana exporter with the OTLP exporter under the same load. A third run without `@instana/collector`
(`no-tracing`) is the reference.

```
npm run test:performance                                       # all variants, then the comparison table
npx mocha --config test/performance/.mocharc.js --grep otlp    # one variant
npx mocha --config test/performance/.mocharc.js --grep burst-10k   # selected cases
node test/performance/compare.js                               # print the table again from the last results
```

Each case is a mocha test. It fails when requests fail, when spans get lost, or when the spans do not arrive in the
format of the variant (Instana or OTLP). The measured numbers (latency, CPU, memory, payload size, time until the spans
arrive) are not asserted, they are written to `results/<variant>.json` and printed by `compare.js`.

| Env var | Default | Meaning |
|---|---|---|
| `PERF_DURATION_S` | 10 | Duration of the `sustained` cases |
| `PERF_BURST_CONNECTIONS` | 100 | Parallel keep-alive connections used by the `burst` cases (see the note in `shared/scenarios.js`) |
| `PERF_DOWNSTREAM_DELAY_MS` | 2 | Response delay of the downstream service the app calls in fan-out cases |

## Adding a case

Add an object to `burst` or `sustained` in `shared/scenarios.js`:

```js
{ name: 'burst-100k-simple', path: '/simple', fanout: 0, requests: 100000, concurrency: BURST_CONNECTIONS }
```

It becomes a test in every variant and shows up in the comparison.

## Adding a new kind of app behaviour (e.g. Kafka, database)

Add a route to `shared/app.js` and point a case's `path` at it. Set `fanout` to the number of exit spans the route
creates, so lost spans are detected. Routes must work identically for all variants.

## Adding a variant

Add a folder with a `default.test.js` that calls `require('../shared/test_base')('<name>')`, add the name to `VARIANTS`
in `shared/runner.js` and to `variants` in `compare.js`, and handle it in `shared/app.js`.

## Layout

- `<variant>/default.test.js`: one mocha file per variant (`no-tracing`, `instana`, `otlp`)
- `shared/test_base.js`: the suite every variant runs, with the assertions
- `shared/scenarios.js`: the cases
- `shared/app.js`: the app under test (loads the collector depending on `PERF_VARIANT`)
- `shared/receiver.js`: fake agent and OTLP backend, records span arrival times and format
- `shared/runner.js`: starts app and receiver, applies the load, collects the numbers
- `compare.js`: prints the comparison
