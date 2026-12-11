/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

/**
 * Feature spec: native add-ons (event-loop-stats, gcstats.js) must load on every supported system and Node.js version.
 *
 * A spec only describes the feature. Which systems exist, how containers are hardened and how results are reported is
 * the business of the runner (bin/system-matrix-test/run.js).
 *
 *  - name, title (tab in the report), description
 *  - systems   ids or tags from systems.js, empty means all systems
 *  - prepare   builds the install that is mounted into the container (runs on the host, with network access)
 *  - staticCheck  optional, for systems that cannot be executed: returns a list of problems, empty means success
 *  - command   what runs inside of the container (no network)
 *  - verify    receives the JSON printed by the command and returns a list of problems, empty means success
 */

const fs = require('fs');
const path = require('path');

// The add-ons are removed from node_modules on purpose. They have to be missing so that the feature (unpacking the
// precompiled archives that ship with shared-metrics) is what makes them available.
const NATIVE_ADDONS = ['event-loop-stats', 'gcstats.js'];

function prepare({ helpers, dir }) {
  helpers.installPackages({ dir, packages: ['packages/core', 'packages/shared-metrics'] });
  helpers.copyFile(path.join(__dirname, 'probe.js'), path.join(dir, 'probe.js'));
  // Not needed at runtime. The .bin symlinks cannot be read through the read-only bind mount without capabilities.
  NATIVE_ADDONS.forEach(name => fs.rmSync(path.join(dir, 'node_modules', name), { recursive: true, force: true }));
  fs.rmSync(path.join(dir, '.tarballs'), { recursive: true, force: true });
  fs.rmSync(path.join(dir, 'node_modules', '.bin'), { recursive: true, force: true });
}

// Prebuilds exist per operating system, architecture, libc (Linux only) and Node.js ABI. Used for systems that cannot
// be executed in a container: the archives have to be part of the published package, no matter where it runs.
function staticCheck({ system, dir }) {
  const base = path.join(dir, 'node_modules', '@instana', 'shared-metrics', 'addons', system.os, system.arch);
  const prefix = system.os === 'linux' ? path.join(base, system.libc, system.abi) : path.join(base, system.abi);
  return NATIVE_ADDONS.filter(name => !fs.existsSync(path.join(prefix, `${name}.tar.gz`))).map(
    name =>
      `no precompiled ${name} for ${system.os}/${system.arch}${system.libc ? `/${system.libc}` : ''}/ABI ${system.abi}`
  );
}

function verify({ result }) {
  const problems = [];
  if (!result.libuvSupported) problems.push('event-loop-stats (libuv) was not loaded');
  if (!result.gcSupported) problems.push('gcstats.js (gc) was not loaded');
  if (!result.unpackedPrecompiled) {
    problems.push('the precompiled add-ons were not unpacked (feature not exercised)');
    result.relevantLogs.filter(l => l.includes('not available')).forEach(l => problems.push(l.replace(/^\w+: /, '')));
  }
  return problems;
}

module.exports = {
  name: 'native-module-retry',
  title: 'Prebuilds',
  description: 'precompiled native add-ons are unpacked and loaded',
  systems: [],
  prepare,
  staticCheck,
  command: () => ['node', 'probe.js'],
  verify,
  summarize: result => `libuv=${result.libuvSupported} gc=${result.gcSupported} unpacked=${result.unpackedPrecompiled}`
};
