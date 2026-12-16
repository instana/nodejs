/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

/**
 * Starts the app and the receiver for one variant and runs cases against them (used by test_base.js). The load
 * generator (this process), the app and the receiver run in separate processes, so measuring does not slow down the
 * app.
 */

const { fork } = require('child_process');
const fs = require('fs');
const http = require('http');
const path = require('path');

const { summarize, round, sleep } = require('./util');

const VARIANTS = ['no-tracing', 'instana', 'otlp'];
const WARMUP_REQUESTS = 200;
const DRAIN_MAX_MS = 20000;
const DRAIN_STABLE_MS = 3000;
const RESULTS_DIR = path.join(__dirname, '..', 'results');

function waitForMessage(child, type, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.removeListener('message', onMessage);
      reject(new Error(`Timeout waiting for message "${type}"`));
    }, timeoutMs);
    function onMessage(message) {
      if (message && message.type === type) {
        clearTimeout(timer);
        child.removeListener('message', onMessage);
        resolve(message);
      }
    }
    child.on('message', onMessage);
  });
}

function receiverRequest(agentPort, method, urlPath) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: agentPort, path: urlPath, method }, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', c => {
        body += c;
      });
      res.on('end', () => resolve(JSON.parse(body)));
    });
    req.on('error', reject);
    req.end();
  });
}

function applyLoad({ port, path: urlPath, concurrency, durationMs, requests }) {
  const agent = new http.Agent({ keepAlive: true, maxSockets: concurrency });
  const latencies = [];
  let errors = 0;
  const errorReasons = {};
  let sent = 0;
  const start = process.hrtime.bigint();
  const startedAt = Date.now();
  const deadline = startedAt + durationMs;

  function shouldContinue() {
    return requests != null ? sent < requests : Date.now() < deadline;
  }

  function oneRequest() {
    return new Promise(resolve => {
      const t0 = process.hrtime.bigint();
      const req = http.get({ host: '127.0.0.1', port, path: urlPath, agent }, res => {
        res.resume();
        res.on('end', () => {
          if (res.statusCode === 200) {
            latencies.push(Number(process.hrtime.bigint() - t0) / 1e6);
          } else {
            errors++;
            errorReasons[`HTTP ${res.statusCode}`] = (errorReasons[`HTTP ${res.statusCode}`] || 0) + 1;
          }
          resolve();
        });
      });
      req.on('error', err => {
        errors++;
        const key = `${err.code || err.message}${req.reusedSocket ? ' (reused socket)' : ' (new socket)'}`;
        errorReasons[key] = (errorReasons[key] || 0) + 1;
        resolve();
      });
    });
  }

  async function worker() {
    while (shouldContinue()) {
      sent++;
      await oneRequest();
    }
  }

  const workers = [];
  for (let i = 0; i < concurrency; i++) workers.push(worker());

  return Promise.all(workers).then(() => {
    agent.destroy();
    return {
      latencies,
      errors,
      errorReasons,
      sent,
      startedAt,
      elapsedMs: Number(process.hrtime.bigint() - start) / 1e6
    };
  });
}

// Waits until no new spans arrive any more, so that spans which are still buffered in the app are counted.
async function drain(agentPort) {
  const start = Date.now();
  let last = (await receiverRequest(agentPort, 'GET', '/__stats')).spans;
  let lastChange = Date.now();

  while (Date.now() - start < DRAIN_MAX_MS) {
    await sleep(500);
    const current = (await receiverRequest(agentPort, 'GET', '/__stats')).spans;
    if (current !== last) {
      last = current;
      lastChange = Date.now();
    } else if (Date.now() - lastChange >= DRAIN_STABLE_MS) {
      break;
    }
  }
}

async function runScenario({ appPort, agentPort, app, instrumented, scenario }) {
  await receiverRequest(agentPort, 'POST', '/__reset');
  app.send('reset');
  await waitForMessage(app, 'reset');

  const load = await applyLoad({
    port: appPort,
    path: scenario.path,
    concurrency: scenario.concurrency,
    durationMs: scenario.durationMs,
    requests: scenario.requests
  });

  app.send('stats');
  const runtime = (await waitForMessage(app, 'stats')).data;

  await drain(agentPort);
  const received = await receiverRequest(agentPort, 'GET', '/__stats');

  // Failed requests are not in `latencies` and do not create the expected spans.
  const requests = load.sent;
  const succeeded = load.latencies.length;
  const expectedSpans = instrumented ? succeeded * (1 + scenario.fanout) : 0;

  return {
    scenario: scenario.name,
    description: scenario.description,
    config: {
      fanout: scenario.fanout,
      concurrency: scenario.concurrency,
      requests: scenario.requests,
      durationMs: scenario.durationMs
    },
    requests,
    errors: load.errors,
    errorReasons: load.errorReasons,
    totalLoadDurationMs: round(load.elapsedMs),
    // first request sent until the last span arrived at the receiver
    totalRoundTripMs: received.lastAt ? round(received.lastAt - load.startedAt) : null,
    throughputRps: round(succeeded / (load.elapsedMs / 1000)),
    requestLatencyMs: summarize(load.latencies),
    cpuMsPerRequest: round((runtime.cpuUserMs + runtime.cpuSystemMs) / Math.max(1, succeeded), 4),
    eventLoopDelayMs: {
      mean: round(runtime.eventLoopDelayMs.mean),
      p99: round(runtime.eventLoopDelayMs.p99),
      max: round(runtime.eventLoopDelayMs.max)
    },
    cpuTotalMs: round(runtime.cpuUserMs + runtime.cpuSystemMs),
    peakRssMB: round(runtime.peakRssMB),
    heapUsedMB: round(runtime.heapUsedMB),
    spans: {
      expected: expectedSpans,
      received: received.spans,
      lost: instrumented ? Math.max(0, expectedSpans - received.spans) : 0,
      payloads: received.payloads,
      bytes: received.bytes,
      bytesPerSpan: received.spans ? round(received.bytes / received.spans) : 0,
      formats: received.formats
    },
    // span end until arrival at the receiver, includes the span buffer's transmission delay
    deliveryLatencyMs: received.delivery
  };
}

async function startEnvironment(variant) {
  if (!VARIANTS.includes(variant)) {
    throw new Error(`Unknown variant "${variant}". Expected one of: ${VARIANTS.join(', ')}`);
  }
  const instrumented = variant !== 'no-tracing';

  const receiver = fork(path.join(__dirname, 'receiver.js'), { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
  const { agentPort, downstreamPort } = await waitForMessage(receiver, 'listening');

  const app = fork(path.join(__dirname, 'app.js'), {
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
    env: Object.assign({}, process.env, {
      PERF_VARIANT: variant,
      PERF_DOWNSTREAM_PORT: String(downstreamPort),
      INSTANA_AGENT_PORT: String(agentPort),
      INSTANA_LOG_LEVEL: 'warn',
      INSTANA_DISABLE_USE_OPENTELEMETRY: 'true',
      INSTANA_TRACING_OTLP_ENABLED: variant === 'otlp' ? 'true' : 'false'
    })
  });

  const stop = () => {
    app.kill('SIGTERM');
    receiver.kill('SIGTERM');
  };
  process.once('exit', stop);

  try {
    const { port: appPort } = await waitForMessage(app, 'ready');

    if (instrumented) {
      // Spans are only sent once the collector has announced itself to the receiver.
      const start = Date.now();
      for (;;) {
        const stats = await receiverRequest(agentPort, 'GET', '/__stats');
        if (stats.announced > 0) break;
        if (Date.now() - start > 30000) throw new Error('Collector did not connect to the receiver.');
        await sleep(200);
      }
    }

    await applyLoad({ port: appPort, path: '/fanout?n=5', concurrency: 10, requests: WARMUP_REQUESTS });
    if (instrumented) {
      await drain(agentPort);
      const warm = await receiverRequest(agentPort, 'GET', '/__stats');
      if (warm.spans === 0) {
        throw new Error('Receiver did not get any spans during warm-up. Is the collector sending to the receiver?');
      }
    }

    return {
      variant,
      stop,
      runCase: scenario => runScenario({ appPort, agentPort, app, instrumented, scenario })
    };
  } catch (err) {
    stop();
    throw err;
  }
}

function writeResults(variant, scenarios) {
  const output = {
    variant,
    node: process.version,
    platform: `${process.platform}-${process.arch}`,
    date: new Date().toISOString(),
    scenarios
  };
  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  fs.writeFileSync(path.join(RESULTS_DIR, `${variant}.json`), JSON.stringify(output, null, 2));
}

module.exports = { startEnvironment, writeResults, VARIANTS };
