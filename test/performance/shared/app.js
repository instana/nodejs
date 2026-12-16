/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

/**
 * The application under test. It is the same for every variant (PERF_VARIANT=no-tracing|instana|otlp), only the way
 * @instana/collector is loaded differs.
 *
 * Routes:
 * - GET /simple         one entry span (plain request handling)
 * - GET /fanout?n=<N>   one entry span plus N parallel outgoing HTTP calls (N exit spans), e.g. a service calling
 *                       many downstream services
 *
 * Runtime stats are requested via IPC instead of HTTP, so that reading them does not create spans.
 */

const variant = process.env.PERF_VARIANT || 'instana';

if (variant === 'instana') {
  require('@instana/collector')();
} else if (variant === 'otlp') {
  // The OTLP port can only be set in code, it defaults to 4318.
  require('@instana/collector')({
    tracing: { otlp: { enabled: true, port: Number(process.env.INSTANA_AGENT_PORT) } }
  });
}

const http = require('http');
const { monitorEventLoopDelay } = require('perf_hooks');

const downstreamPort = Number(process.env.PERF_DOWNSTREAM_PORT);
// Without a bound, a large fan-out exhausts the local ports (EADDRNOTAVAIL), which also breaks the connection of the
// collector to the receiver.
const downstreamAgent = new http.Agent({ keepAlive: true, maxSockets: 100, maxFreeSockets: 100 });

function callDownstream() {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port: downstreamPort, path: '/d', agent: downstreamAgent }, res => {
      res.resume();
      res.on('end', resolve);
    });
    req.on('error', reject);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');

  if (url.pathname === '/simple') {
    res.end('OK');
    return;
  }

  if (url.pathname === '/fanout') {
    const n = Number(url.searchParams.get('n') || 10);
    const calls = [];
    for (let i = 0; i < n; i++) calls.push(callDownstream());
    Promise.all(calls).then(
      () => res.end('OK'),
      () => {
        res.statusCode = 500;
        res.end('error');
      }
    );
    return;
  }

  res.statusCode = 404;
  res.end();
});

const eventLoop = monitorEventLoopDelay({ resolution: 10 });
let cpuStart = process.cpuUsage();
let wallStart = process.hrtime.bigint();
let peakRss = 0;

setInterval(() => {
  peakRss = Math.max(peakRss, process.memoryUsage().rss);
}, 250).unref();

function resetStats() {
  eventLoop.reset();
  cpuStart = process.cpuUsage();
  wallStart = process.hrtime.bigint();
  peakRss = process.memoryUsage().rss;
}

function collectStats() {
  const cpu = process.cpuUsage(cpuStart);
  const wallMs = Number(process.hrtime.bigint() - wallStart) / 1e6;
  const mem = process.memoryUsage();
  peakRss = Math.max(peakRss, mem.rss);
  return {
    wallMs,
    cpuUserMs: cpu.user / 1000,
    cpuSystemMs: cpu.system / 1000,
    eventLoopDelayMs: {
      mean: eventLoop.mean / 1e6,
      p50: eventLoop.percentile(50) / 1e6,
      p99: eventLoop.percentile(99) / 1e6,
      max: eventLoop.max / 1e6
    },
    peakRssMB: peakRss / 1024 / 1024,
    heapUsedMB: mem.heapUsed / 1024 / 1024
  };
}

process.on('message', message => {
  if (message === 'reset') {
    resetStats();
    process.send({ type: 'reset' });
  } else if (message === 'stats') {
    process.send({ type: 'stats', data: collectStats() });
  }
});

process.on('SIGTERM', () => process.exit(0));

eventLoop.enable();
server.listen(0, '127.0.0.1', () => {
  process.send({ type: 'ready', port: server.address().port });
});
