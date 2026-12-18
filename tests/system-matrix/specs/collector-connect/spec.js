/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

/**
 * Feature spec (smoke test): the collector starts on every supported system and Node.js version and connects to an
 * agent. The probe runs a minimal agent stub next to the collector, so no network is needed.
 */

const fs = require('fs');
const path = require('path');

function prepare({ helpers, dir }) {
  helpers.installPackages({ dir, packages: ['packages/core', 'packages/shared-metrics', 'packages/collector'] });
  helpers.copyFile(path.join(__dirname, 'probe.js'), path.join(dir, 'probe.js'));
  // Not needed at runtime. The .bin symlinks cannot be read through the read-only bind mount without capabilities.
  fs.rmSync(path.join(dir, '.tarballs'), { recursive: true, force: true });
  fs.rmSync(path.join(dir, 'node_modules', '.bin'), { recursive: true, force: true });
}

function verify({ result }) {
  const problems = [];
  if (!result.hostLookup) problems.push('the collector never looked up the agent (GET /)');
  if (!result.announced) problems.push('the collector did not announce itself to the agent');
  if (!result.agentReady) problems.push('the collector never asked whether the agent is ready');
  if (!result.metricsReceived) problems.push('the agent received no metrics');
  if (!result.connected) problems.push('collector.isConnected() is false');
  if (problems.length) {
    result.relevantLogs.forEach(l => problems.push(l));
  }
  return problems;
}

module.exports = {
  name: 'collector-connect',
  title: 'Collector connect',
  description: 'the collector starts and connects to an agent',
  systems: [],
  prepare,
  command: () => ['node', 'probe.js'],
  verify,
  summarize: result =>
    `announced=${result.announced} ready=${result.agentReady} metrics=${result.metricsReceived} ` +
    `connected=${result.connected}`
};
