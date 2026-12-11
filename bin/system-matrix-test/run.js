/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

/**
 * Generic system matrix test: runs ONE feature (a "spec") on MANY systems (container images, see systems.js).
 * Which Node.js versions are covered is decided by the systems. The runner knows nothing about a feature, everything
 * feature specific lives in specs/<name>/spec.js.
 *
 *   node bin/system-matrix-test/run.js                # every spec, on every system, one after the other
 *   node bin/system-matrix-test/run.js --list
 *   node bin/system-matrix-test/run.js <spec> [--system <id|tag>,...] [--branch <ref>] [--keep] [--no-open]
 *   node bin/system-matrix-test/run.js <spec> --local
 *
 * With --branch the packages are taken from that git ref (a temporary worktree) instead of the working tree. A plain
 * branch name resolves to `origin/<name>` if that exists, so `--branch main` means the remote main. The spec and its
 * probe always come from the current checkout, only the code under test changes.
 *
 * With --local the spec runs on this machine without Docker (for example on a Windows machine). That is not hardened,
 * the packages under test are executed with the rights of the current user.
 *
 * Exit code is 0 only if every selected system passed. A system that cannot be executed (no container) is `NOT RUN`
 * and counts as not passed.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const { ensureImage, runHardened, probePlatform, probeDocker } = require('./lib/docker');
const { createHelpers } = require('./lib/stage');
const { select } = require('./systems');
const windowsVm = require('./lib/qemu-windows');
const { writeReport } = require('./lib/report');

const repoRoot = path.join(__dirname, '..', '..');
const specsDir = path.join(__dirname, 'specs');
const SPEC_NAME_PATTERN = /^[a-z0-9-]+$/;
const REF_PATTERN = /^[\w][\w./-]*$/;

function parseArgs(argv) {
  const opts = { list: false, keep: false, local: false, open: true, system: [], branch: undefined, spec: undefined };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--list') opts.list = true;
    else if (a === '--keep') opts.keep = true;
    else if (a === '--local') opts.local = true;
    else if (a === '--no-open') opts.open = false;
    else if (a === '--system') opts.system = String(argv[++i]).split(',');
    else if (a === '--branch') opts.branch = String(argv[++i]);
    else if (a.startsWith('--')) throw new Error(`Unknown option ${a}`);
    else opts.spec = a;
  }
  return opts;
}

function git(args) {
  return execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function resolveRef(branch) {
  if (!REF_PATTERN.test(branch)) {
    throw new Error(`Invalid --branch value: ${branch}`);
  }
  const candidates = [`origin/${branch}`, branch];
  const found = candidates.find(c => {
    try {
      git(['rev-parse', '--verify', '--quiet', `${c}^{commit}`]);
      return true;
    } catch (e) {
      return false;
    }
  });
  if (!found) {
    throw new Error(`Unknown git ref "${branch}" (tried ${candidates.join(', ')}). Run git fetch first?`);
  }
  return { ref: found, sha: git(['rev-parse', '--short', found]) };
}

function listSpecs() {
  return fs
    .readdirSync(specsDir, { withFileTypes: true })
    .filter(d => d.isDirectory() && fs.existsSync(path.join(specsDir, d.name, 'spec.js')))
    .map(d => d.name);
}

function loadSpec(name) {
  if (!SPEC_NAME_PATTERN.test(name || '')) {
    throw new Error(`Invalid spec name: ${name}`);
  }
  const file = path.join(specsDir, name, 'spec.js');
  if (!fs.existsSync(file)) {
    throw new Error(`Unknown spec "${name}". Available: ${listSpecs().join(', ')}`);
  }
  return require(file);
}

function parseResult(stdout) {
  const line = stdout.split('\n').find(l => l.startsWith('PROBE_RESULT '));
  return line ? JSON.parse(line.substring('PROBE_RESULT '.length)) : null;
}

function checkWithoutContainer({ spec, system, stageDir }) {
  const row = { system: system.id, status: 'NOT RUN', problems: [], result: null };
  const problems = spec.staticCheck ? spec.staticCheck({ system, dir: stageDir }) : [];
  if (problems.length) {
    row.status = 'FAIL';
    row.problems = problems;
  } else {
    const reason = system.notRunReason || 'cannot be executed here';
    row.problems = [spec.staticCheck ? `${reason}, only the static check passed` : `${reason}, nothing was checked`];
  }
  return row;
}

function evaluate({ spec, system, run }) {
  const row = { system: system.id, status: 'FAIL', problems: [], result: parseResult(run.stdout) };
  if (run.timedOut) {
    row.status = 'ERROR';
    row.problems = ['run timed out'];
  } else if (!row.result) {
    row.status = 'ERROR';
    row.problems = [`no result (exit ${run.status}): ${run.stderr.trim().split('\n').slice(-3).join(' | ')}`];
  } else {
    row.problems = spec.verify({ result: row.result, system });
    row.status = row.problems.length ? 'FAIL' : 'OK';
  }
  return row;
}

function runOnSystem({ spec, system, stageDir }) {
  const run = runHardened({
    image: system.image,
    platform: system.platform,
    stageDir,
    command: spec.command({ system }),
    timeoutMs: system.platform ? 300000 : 120000
  });
  return evaluate({ spec, system, run });
}

/**
 * Runs the command directly on this machine (no container, no hardening). This is how a spec is executed on systems
 * that have no container image, for example on a Windows machine.
 */
function runLocal({ spec, system, stageDir }) {
  const [cmd, ...args] = spec.command({ system });
  const res = spawnSync(cmd === 'node' ? process.execPath : cmd, args, {
    cwd: stageDir,
    encoding: 'utf8',
    timeout: 120000,
    maxBuffer: 16 * 1024 * 1024
  });
  const timedOut = Boolean(res.error && res.error.code === 'ETIMEDOUT');
  return evaluate({
    spec,
    system,
    run: { status: res.status, stdout: res.stdout || '', stderr: res.stderr || res.error?.message || '', timedOut }
  });
}

function localSystem() {
  const major = process.versions.node.split('.')[0];
  return { id: `local-${process.platform}-${process.arch}-node${major}`, os: process.platform, arch: process.arch };
}

/**
 * Preflight, part of every run. Returns a map of platform -> problem for platforms that cannot be started, so that the
 * affected systems are reported with the fix instead of failing with a cryptic error.
 */
function preflight(systems) {
  const blocked = {};
  if (systems.some(s => s.backend === 'qemu-windows')) {
    const vm = windowsVm.prepareVm();
    console.log(`Preflight: windows vm ${vm.ready ? 'ok' : 'NOT AVAILABLE'}`);
    if (!vm.ready) {
      blocked['qemu-windows'] = vm.todo;
    }
  }
  const containerSystems = systems.filter(s => s.container !== false && s.image && !s.backend);
  if (!containerSystems.length) {
    return blocked;
  }
  const docker = probeDocker();
  if (!docker.ok) {
    throw new Error(docker.hint);
  }
  console.log(`Preflight: Docker ${docker.version}`);
  const platforms = [...new Set(containerSystems.map(s => s.platform))];
  platforms.forEach(platform => {
    const first = containerSystems.find(s => s.platform === platform);
    ensureImage(first.image, platform);
    const probe = probePlatform(first.image, platform);
    console.log(`Preflight: ${platform.padEnd(14)} ${probe.ok ? 'ok' : 'NOT AVAILABLE'}`);
    if (!probe.ok) {
      blocked[platform] = probe.hint;
    }
  });
  return blocked;
}

function runInWindowsVm({ spec, system, stageDir }) {
  const [, ...args] = spec.command({ system });
  const run = windowsVm.runInVm({ uploadDir: stageDir, arch: system.arch, nodeMajor: system.nodeMajor, args });
  return evaluate({ spec, system, run });
}

function runSpec(spec, opts) {
  if (opts.local && opts.system.length) {
    throw new Error('--local runs on this machine, it cannot be combined with --system');
  }
  const systems = opts.local ? [localSystem()] : select(opts.system.length ? opts.system : spec.systems);
  if (!systems.length) {
    throw new Error('No system selected, check --system');
  }

  const workRoot = fs.mkdtempSync(path.join(os.tmpdir(), `system-matrix-test-${spec.name}-`));
  const stageDir = path.join(workRoot, 'stage');
  const worktreeDir = path.join(workRoot, 'worktree');
  let sourceRoot = repoRoot;
  let source = `${git(['branch', '--show-current']) || 'detached HEAD'} (working tree)`;
  let resolved;
  if (opts.branch) {
    resolved = resolveRef(opts.branch);
    source = `${resolved.ref} (${resolved.sha})`;
  }
  console.log(`\nFeature "${spec.name}" on ${systems.length} system(s), code from ${source}`);

  const rows = [];
  try {
    const blocked = opts.local ? {} : preflight(systems);
    if (opts.branch) {
      git(['worktree', 'add', '--detach', worktreeDir, resolved.ref]);
      sourceRoot = worktreeDir;
    }
    // Staged once on the host (with network access) and mounted read-only into every container (without network).
    // With --local the staged install is used directly.
    spec.prepare({ helpers: createHelpers({ repoRoot: sourceRoot }), dir: stageDir, repoRoot: sourceRoot });

    systems.forEach(system => {
      let row;
      try {
        if (system.backend === 'qemu-windows' && blocked['qemu-windows']) {
          row = { system: system.id, status: 'ERROR', problems: blocked['qemu-windows'], result: null };
        } else if (system.backend === 'qemu-windows') {
          row = runInWindowsVm({ spec, system, stageDir });
        } else if (blocked[system.platform]) {
          row = { system: system.id, status: 'ERROR', problems: [blocked[system.platform]], result: null };
        } else if (opts.local) {
          row = runLocal({ spec, system, stageDir });
        } else if (system.container === false) {
          row = checkWithoutContainer({ spec, system, stageDir });
        } else {
          ensureImage(system.image, system.platform);
          row = runOnSystem({ spec, system, stageDir });
        }
      } catch (e) {
        row = { system: system.id, status: 'ERROR', problems: [e.message.split('\n')[0]], result: null };
      }
      rows.push(row);

      const r = row.result;
      const facts = r ? `${r.node} abi ${r.abi} ${r.arch}/${r.libc} ${spec.summarize(r)}` : '';
      console.log(`  ${system.id.padEnd(26)} ${row.status.padEnd(7)} ${facts}`);
      row.problems.forEach(p => console.log(`      - ${p}`));
    });
  } finally {
    if (opts.branch) {
      try {
        git(['worktree', 'remove', '--force', worktreeDir]);
      } catch (e) {
        git(['worktree', 'prune']);
      }
    }
    if (opts.keep) {
      console.log(`\nStaged install kept in ${stageDir}`);
    } else {
      fs.rmSync(workRoot, { recursive: true, force: true });
    }
  }

  const ok = rows.filter(r => r.status === 'OK').length;
  console.log(`\n${spec.name}: ${ok}/${rows.length} systems passed`);
  return { spec, source, systems, rows };
}

function main() {
  const opts = parseArgs(process.argv.slice(2));

  if (opts.list) {
    console.log('Available feature specs:');
    listSpecs().forEach(n => console.log(`  ${n}  -  ${loadSpec(n).description}`));
    return 0;
  }

  // Without a spec every spec runs, one after the other, on every system.
  const names = opts.spec ? [opts.spec] : listSpecs();
  const results = names.map(name => runSpec(loadSpec(name), opts));
  const report = writeReport(results, opts.open && !process.env.CI);
  console.log(`\nReport: ${report}`);
  return results.some(r => r.rows.some(row => row.status !== 'OK')) ? 1 : 0;
}

// The Windows VM stays up for the whole run, it is shut down here, also after an error or an interrupt.
['SIGINT', 'SIGTERM'].forEach(signal =>
  process.on(signal, () => {
    windowsVm.shutdownVm();
    process.exit(130);
  })
);

try {
  process.exitCode = main();
} catch (e) {
  console.error(e.message);
  process.exitCode = 2;
} finally {
  windowsVm.shutdownVm();
}
