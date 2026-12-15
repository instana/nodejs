/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

// Prints the results of the variants side by side. Percentages are relative to the no-tracing run (without @instana/collector).

const fs = require('fs');
const path = require('path');
const { round } = require('./shared/util');

const resultsDir = path.join(__dirname, 'results');
const variants = ['no-tracing', 'instana', 'otlp'];

const loaded = {};
variants.forEach(variant => {
  const file = path.join(resultsDir, `${variant}.json`);
  if (fs.existsSync(file)) loaded[variant] = JSON.parse(fs.readFileSync(file, 'utf8'));
});

const present = variants.filter(v => loaded[v]);
if (!present.length) {
  console.error('No results found. Run `npm run test:performance` first.');
  process.exit(1);
}

function pad(value, width) {
  return String(value).padEnd(width);
}

function delta(value, base) {
  if (value == null || base == null || base === 0) return '';
  const pct = ((value - base) / base) * 100;
  return ` (${pct >= 0 ? '+' : ''}${round(pct, 1)}%)`;
}

const metrics = [
  { label: 'requests sent / failed', get: s => `${s.requests} / ${s.errors}`, plain: true },
  { label: 'all requests answered (ms)', get: s => s.totalLoadDurationMs },
  {
    label: 'first request -> last span received (ms)',
    get: s => s.totalRoundTripMs,
    onlyInstrumented: true
  },
  { label: 'throughput (req/s)', get: s => s.throughputRps },
  { label: 'request latency p50 (ms)', get: s => s.requestLatencyMs.p50 },
  { label: 'request latency p95 (ms)', get: s => s.requestLatencyMs.p95 },
  { label: 'request latency p99 (ms)', get: s => s.requestLatencyMs.p99 },
  { label: 'cpu total (ms)', get: s => s.cpuTotalMs },
  { label: 'cpu per request (ms)', get: s => s.cpuMsPerRequest },
  { label: 'event loop delay p99 (ms)', get: s => s.eventLoopDelayMs.p99 },
  { label: 'peak rss (MB)', get: s => s.peakRssMB },
  { label: 'heap used at end (MB)', get: s => s.heapUsedMB },
  { label: 'delivery span end->receiver p50 (ms)', get: s => s.deliveryLatencyMs.p50, onlyInstrumented: true },
  { label: 'delivery span end->receiver p95 (ms)', get: s => s.deliveryLatencyMs.p95, onlyInstrumented: true },
  { label: 'delivery span end->receiver p99 (ms)', get: s => s.deliveryLatencyMs.p99, onlyInstrumented: true },
  { label: 'spans received', get: s => s.spans.received, onlyInstrumented: true },
  { label: 'spans lost', get: s => s.spans.lost, onlyInstrumented: true },
  { label: 'payload bytes per span', get: s => s.spans.bytesPerSpan, onlyInstrumented: true },
  { label: 'payload bytes total', get: s => s.spans.bytes, onlyInstrumented: true },
  { label: 'payload requests to receiver', get: s => s.spans.payloads, onlyInstrumented: true }
];

const scenarioNames = loaded[present[0]].scenarios.map(s => s.scenario);

scenarioNames.forEach(name => {
  const description = loaded[present[0]].scenarios.find(s => s.scenario === name).description;
  console.log(`\n=== ${name}${description ? `: ${description}` : ''} ===`);
  const byVariant = {};
  present.forEach(v => {
    byVariant[v] = loaded[v].scenarios.find(s => s.scenario === name);
  });

  const first = byVariant[present[0]];
  const load =
    first.config.requests != null ? `requests=${first.config.requests}` : `${first.config.durationMs / 1000}s`;
  console.log(`(fanout=${first.config.fanout}, concurrency=${first.config.concurrency}, ${load})`);
  console.log(pad('metric', 40) + present.map(v => pad(v, 26)).join(''));

  metrics.forEach(metric => {
    const base = byVariant['no-tracing'] ? metric.get(byVariant['no-tracing']) : undefined;
    const row = present
      .map(v => {
        if (!byVariant[v]) return pad('-', 26);
        if (metric.onlyInstrumented && v === 'no-tracing') return pad('-', 26);
        const value = metric.get(byVariant[v]);
        const withDelta = v !== 'no-tracing' && !metric.onlyInstrumented && !metric.plain;
        const text = value == null ? '-' : `${value}${withDelta ? delta(value, base) : ''}`;
        return pad(text, 26);
      })
      .join('');
    console.log(pad(metric.label, 40) + row);
  });

  if (byVariant.instana && byVariant.otlp) {
    const i = byVariant.instana;
    const o = byVariant.otlp;
    console.log(
      `otlp vs instana: round trip${delta(o.totalRoundTripMs, i.totalRoundTripMs)}, ` +
        `throughput${delta(o.throughputRps, i.throughputRps)}, ` +
        `cpu/req${delta(o.cpuMsPerRequest, i.cpuMsPerRequest)}, ` +
        `delivery p95${delta(o.deliveryLatencyMs.p95, i.deliveryLatencyMs.p95)}, ` +
        `bytes/span${delta(o.spans.bytesPerSpan, i.spans.bytesPerSpan)}`
    );
  }
});
