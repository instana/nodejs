/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

/**
 * Probe that runs INSIDE the container. It loads the native add-ons through the real production code path
 * (shared-metrics libuv.js and gc.js -> nativeModuleRetry) and prints exactly one JSON line with the result.
 */

const path = require('path');

const sharedMetricsDir = path.join(process.cwd(), 'node_modules', '@instana', 'shared-metrics');

// The packages were installed on the host with a different Node.js version. npm skips optional dependencies whose
// "engines" do not match the Node.js version of the target system, so do the same here before anything is loaded.
const semver = require(path.join(process.cwd(), 'node_modules', 'semver'));
const sharedMetricsPkg = require(path.join(sharedMetricsDir, 'package.json'));
Object.keys(sharedMetricsPkg.optionalDependencies || {}).forEach(name => {
  const dir = path.join(process.cwd(), 'node_modules', name);
  try {
    const engine = require(path.join(dir, 'package.json')).engines?.node;
    if (engine && !semver.satisfies(process.version, engine)) {
      require('fs').rmSync(dir, { recursive: true, force: true });
    }
  } catch (e) {
    // not installed
  }
});

const logs = [];
const record = level => msg => logs.push(`${level}: ${msg}`);
const logger = { debug: record('debug'), info: record('info'), warn: record('warn'), error: record('error') };

require(path.join(sharedMetricsDir, 'src', 'util')).init({ logger });
const libuv = require(path.join(sharedMetricsDir, 'src', 'libuv'));
const gc = require(path.join(sharedMetricsDir, 'src', 'gc'));
libuv.init();
gc.init();

function libc() {
  try {
    // Resolved from the staged install (dependency of @instana/shared-metrics), not from the repo root.
    // eslint-disable-next-line import/no-extraneous-dependencies
    return require('detect-libc').familySync() || 'unknown';
  } catch (e) {
    return 'unknown';
  }
}

function finish() {
  const result = {
    node: process.version,
    abi: process.versions.modules,
    arch: process.arch,
    libc: libc(),
    libuvSupported: libuv.currentPayload.statsSupported === true,
    gcSupported: gc.currentPayload.statsSupported === true,
    unpackedPrecompiled: logs.some(l => l.includes('has been successful') && l.includes('after copying precompiled')),
    relevantLogs: logs.filter(l => /precompiled|unpack|Could not load|failed/i.test(l)).slice(0, 12)
  };
  // eslint-disable-next-line no-console
  console.log(`PROBE_RESULT ${JSON.stringify(result)}`);
  process.exit(0);
}

const deadline = Date.now() + 20000;
(function wait() {
  const ready = libuv.currentPayload.statsSupported === true && gc.currentPayload.statsSupported === true;
  if (ready || Date.now() > deadline) {
    finish();
    return;
  }
  setTimeout(wait, 100);
})();
