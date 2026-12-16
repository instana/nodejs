/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

/**
 * The test cases. Every case runs for all variants, so the results are comparable.
 *
 *   name         unique name (select with mocha --grep)
 *   description  the use case the case simulates, shown in the test title and in the comparison
 *   path         app route to call (see app.js)
 *   fanout       outgoing calls per request, i.e. every request creates 1 + fanout spans
 *   concurrency  parallel keep-alive connections
 *   requests     burst: send this many requests as fast as possible
 *   durationMs   sustained: keep the load up for this long
 */
const durationMs = (Number(process.env.PERF_DURATION_S) || 10) * 1000;

// On macOS the listen backlog is capped at 128 (kern.ipc.somaxconn). With many more connections the app resets
// connections while its event loop is busy, which shows up as failed requests. Use PERF_BURST_CONNECTIONS=1000 or
// more on Linux.
const BURST_CONNECTIONS = Number(process.env.PERF_BURST_CONNECTIONS) || 100;

const burst = [
  {
    name: 'burst-10k-simple',
    description: 'traffic spike: 10,000 plain requests, one span each (e.g. a health check hit by many clients)',
    path: '/simple',
    fanout: 0,
    requests: 10000,
    concurrency: BURST_CONNECTIONS
  },
  {
    name: 'burst-10k-fanout-5',
    description: 'traffic spike: 10,000 requests, each calling 5 downstream services (6 spans per request)',
    path: '/fanout?n=5',
    fanout: 5,
    requests: 10000,
    concurrency: BURST_CONNECTIONS
  },
  {
    name: 'burst-25k-simple',
    description: 'bigger traffic spike: 25,000 plain requests, one span each',
    path: '/simple',
    fanout: 0,
    requests: 25000,
    concurrency: BURST_CONNECTIONS
  },
  {
    name: 'burst-50k-simple',
    description: 'very big traffic spike: 50,000 plain requests, one span each',
    path: '/simple',
    fanout: 0,
    requests: 50000,
    concurrency: BURST_CONNECTIONS
  }
];

const sustained = [
  {
    name: 'sustained-simple',
    description: 'steady load: plain requests with one span each, for a fixed time',
    path: '/simple',
    fanout: 0,
    concurrency: 20,
    durationMs
  },
  {
    name: 'sustained-fanout-10',
    description: 'steady load: every request calls 10 downstream services (11 spans per request)',
    path: '/fanout?n=10',
    fanout: 10,
    concurrency: 20,
    durationMs
  },
  // More spans per request than the span buffer holds (tracing.maxBufferedSpans, default 1000).
  {
    name: 'sustained-fanout-1000',
    description: 'one request creates 1,001 spans, more than the span buffer holds',
    path: '/fanout?n=1000',
    fanout: 1000,
    concurrency: 5,
    durationMs
  },
  {
    name: 'sustained-fanout-10000',
    description: 'one request creates 10,001 spans (e.g. a batch job calling many services)',
    path: '/fanout?n=10000',
    fanout: 10000,
    concurrency: 2,
    durationMs
  },
  {
    name: 'sustained-fanout-25000',
    description: 'one request creates 25,001 spans, the extreme case for memory and span buffer',
    path: '/fanout?n=25000',
    fanout: 25000,
    concurrency: 1,
    durationMs
  }
];

module.exports = [...burst, ...sustained];
