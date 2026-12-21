/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

/**
 * Probe that runs INSIDE the container. It starts a minimal Instana agent stub on 127.0.0.1, starts the real
 * @instana/collector and checks that the collector connects to the agent and delivers metrics. Prints exactly one JSON
 * line with the result.
 */

const http = require('http');
const path = require('path');

const AGENT_PORT = 42699;
const TIMEOUT_MS = 45000;

let collector;
const received = { host: false, announce: false, ready: false, metrics: 0 };
const logs = [];
const record = level => msg => logs.push(`${level}: ${msg}`);

function readBody(req, cb) {
  let body = '';
  req.on('data', chunk => {
    body += chunk;
  });
  req.on('end', () => cb(body));
}

// Only what the collector needs for the connection cycle: host lookup, announce, ready check, metrics.
const agent = http.createServer((req, res) => {
  const json = (status, payload) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(payload));
  };
  if (req.method === 'GET' && req.url === '/') {
    received.host = true;
    json(200, { version: 'system-matrix-test-agent-stub' });
  } else if (req.method === 'PUT' && req.url === '/com.instana.plugin.nodejs.discovery') {
    readBody(req, body => {
      received.announce = true;
      json(200, {
        pid: JSON.parse(body).pid,
        agentUuid: 'system-matrix-test',
        secrets: { matcher: 'contains-ignore-case', list: ['key', 'pass', 'secret'] }
      });
    });
  } else if (req.method === 'HEAD' && /^\/com\.instana\.plugin\.nodejs\.\d+$/.test(req.url)) {
    received.ready = true;
    res.writeHead(200).end();
  } else if (req.method === 'POST' && /^\/com\.instana\.plugin\.nodejs\.\d+$/.test(req.url)) {
    readBody(req, () => {
      received.metrics++;
      json(200, []);
    });
  } else {
    res.resume();
    res.writeHead(200).end('{}');
  }
});

function finish() {
  const result = {
    node: process.version,
    abi: process.versions.modules,
    arch: process.arch,
    libc: 'unknown',
    hostLookup: received.host,
    announced: received.announce,
    agentReady: received.ready,
    metricsReceived: received.metrics,
    connected: Boolean(collector && collector.isConnected()),
    relevantLogs: logs.filter(l => /error|fail|warn|cannot|not available/i.test(l)).slice(0, 12)
  };
  // eslint-disable-next-line no-console
  console.log(`PROBE_RESULT ${JSON.stringify(result)}`);
  process.exit(0);
}

agent.listen(AGENT_PORT, '127.0.0.1', () => {
  process.env.INSTANA_AGENT_HOST = '127.0.0.1';
  process.env.INSTANA_AGENT_PORT = String(AGENT_PORT);
  process.env.INSTANA_DISABLE_USAGE_METRICS = 'true';
  const logger = { debug: record('debug'), info: record('info'), warn: record('warn'), error: record('error') };
  logger.child = () => logger;
  collector = require(path.join(process.cwd(), 'node_modules', '@instana', 'collector'))({ logger });

  const deadline = Date.now() + TIMEOUT_MS;
  (function wait() {
    if ((received.metrics > 0 && collector.isConnected()) || Date.now() > deadline) {
      finish();
      return;
    }
    setTimeout(wait, 250);
  })();
});
