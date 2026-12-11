/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

/**
 * Runs a command without a shell (no injection through arguments).
 *
 * @param {string} cmd
 * @param {string[]} args
 * @param {import('child_process').ExecFileSyncOptions} [opts]
 * @returns {string}
 */
function run(cmd, args, opts) {
  const options = Object.assign({ stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' }, opts);
  if (process.platform === 'win32' && cmd === 'npm') {
    // npm is npm.cmd on Windows, which cannot be started without a shell. All arguments are paths created by this
    // script, they are quoted so that spaces (for example in the user name) are kept.
    return String(
      execFileSync(
        'npm.cmd',
        args.map(a => `"${a}"`),
        Object.assign(options, { shell: true })
      )
    );
  }
  return String(execFileSync(cmd, args, options));
}

/**
 * Helpers that are handed to a feature spec. They run on the host and are the only place with network access.
 *
 * @param {{ repoRoot: string }} ctx
 */
function createHelpers({ repoRoot }) {
  return {
    /**
     * Installs monorepo packages (in the given order) from `npm pack` tarballs of the working tree into `dir`. That is
     * the artifact that gets published, so files that are not part of the package (`files` in package.json) are not
     * available, exactly as for a real installation.
     *
     * @param {{ dir: string, packages: string[] }} opts packages are paths relative to the repository root
     */
    installPackages({ dir, packages }) {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(
        path.join(dir, 'package.json'),
        JSON.stringify({ name: 'system-matrix-test-stage', version: '0.0.0', private: true })
      );
      const tarballDir = path.join(dir, '.tarballs');
      fs.mkdirSync(tarballDir, { recursive: true });
      packages.forEach(pkgRel => {
        const packed = run('npm', ['pack', '--silent', '--pack-destination', tarballDir], {
          cwd: path.join(repoRoot, pkgRel)
        });
        const tgz = path.join(tarballDir, packed.trim().split('\n').pop());
        run('npm', ['install', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund', tgz], {
          cwd: dir
        });
      });
    },

    copyFile(src, dest) {
      fs.copyFileSync(src, dest);
    }
  };
}

module.exports = { createHelpers };
