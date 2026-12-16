/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

/**
 * Fake backend in its own, uninstrumented process. It serves two ports:
 *
 * - agent port: implements just enough of the Instana agent protocol for @instana/collector to connect and accepts
 *   spans in the Instana format and in the OTLP format. For every span it records the time between the end of the
 *   span and its arrival here, which is the span creation to span send latency.
 * - downstream port: a trivial service the app calls to create exit spans.
 *
 * GET /__stats returns what has been received, POST /__reset clears it.
 */

const http = require('http');
const { summarize } = require('./util');

const downstreamDelayMs = Number(process.env.PERF_DOWNSTREAM_DELAY_MS || 2);

let announced = 0;
let state = freshState();

function freshState() {
  return {
    payloads: 0,
    spans: 0,
    bytes: 0,
    delivery: [],
    formats: { instana: 0, otlp: 0 },
    firstAt: null,
    lastAt: null
  };
}

function markArrival(arrival) {
  if (state.firstAt == null) state.firstAt = arrival;
  state.lastAt = arrival;
}

function readBody(req, cb) {
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', () => cb(Buffer.concat(chunks)));
}

function send(res, status, body, contentType) {
  let payload = '';
  if (typeof body === 'string') {
    payload = body;
  } else if (body !== undefined) {
    payload = JSON.stringify(body);
  }
  res.writeHead(status, {
    'Content-Type': contentType || (typeof body === 'string' ? 'text/plain' : 'application/json'),
    'Content-Length': Buffer.byteLength(payload)
  });
  res.end(payload);
}

function recordInstanaTraces(arrival, raw) {
  const spans = JSON.parse(raw.toString('utf8'));
  state.formats.instana++;
  state.payloads++;
  state.bytes += raw.length;
  markArrival(arrival);
  for (let i = 0; i < spans.length; i++) {
    state.spans++;
    state.delivery.push(arrival - (spans[i].ts + (spans[i].d || 0)));
  }
}

function recordOtlpTraces(arrival, raw) {
  const body = JSON.parse(raw.toString('utf8'));
  state.formats.otlp++;
  state.payloads++;
  state.bytes += raw.length;
  markArrival(arrival);
  (body.resourceSpans || []).forEach(rs => {
    (rs.scopeSpans || []).forEach(ss => {
      (ss.spans || []).forEach(span => {
        state.spans++;
        state.delivery.push(arrival - Number(span.endTimeUnixNano) / 1e6);
      });
    });
  });
}

const agentServer = http.createServer((req, res) => {
  const url = req.url.split('?')[0];

  if (req.method === 'HEAD') return send(res, 200);

  readBody(req, raw => {
    const arrival = Date.now();

    try {
      if (req.method === 'GET' && url === '/') return send(res, 200, { version: '1.1.999' });
      if (req.method === 'GET' && url === '/__stats') {
        return send(res, 200, {
          announced,
          payloads: state.payloads,
          spans: state.spans,
          bytes: state.bytes,
          formats: state.formats,
          firstAt: state.firstAt,
          lastAt: state.lastAt,
          delivery: summarize(state.delivery)
        });
      }
      if (req.method === 'POST' && url === '/__reset') {
        state = freshState();
        return send(res, 200, { ok: true });
      }

      if (req.method === 'PUT' && url === '/com.instana.plugin.nodejs.discovery') {
        announced++;
        const pid = JSON.parse(raw.toString('utf8')).pid;
        return send(res, 200, {
          agentUuid: 'perf-agent-uuid',
          pid,
          extraHeaders: [],
          secrets: { matcher: 'contains-ignore-case', list: ['key', 'pass', 'secret'] }
        });
      }

      if (req.method === 'POST' && /^\/com\.instana\.plugin\.nodejs\/traces\.\d+$/.test(url)) {
        recordInstanaTraces(arrival, raw);
        return send(res, 200, 'OK');
      }
      if (req.method === 'POST' && url === '/v1/traces') {
        recordOtlpTraces(arrival, raw);
        return send(res, 200, {});
      }
      if (req.method === 'POST' && (url === '/v1/metrics' || url === '/v1/logs')) {
        return send(res, 200, {});
      }

      if (req.method === 'POST' && /^\/com\.instana\.plugin\.nodejs\.\d+$/.test(url)) return send(res, 200, []);
      if (/\/response\.\d+$/.test(url)) return send(res, 204);
      if (url === '/tracermetrics' || /\/profiles\.\d+$/.test(url)) return send(res, 404);

      return send(res, 200, 'OK');
    } catch (e) {
      console.error('Receiver failed to handle', req.method, url, e);
      return send(res, 500, 'error');
    }
  });
});

const downstreamServer = http.createServer((req, res) => {
  req.resume();
  setTimeout(() => send(res, 200, 'ok'), downstreamDelayMs);
});

agentServer.listen(0, '127.0.0.1', () => {
  downstreamServer.listen(0, '127.0.0.1', () => {
    process.send({
      type: 'listening',
      agentPort: agentServer.address().port,
      downstreamPort: downstreamServer.address().port
    });
  });
});

process.on('SIGTERM', () => process.exit(0));
