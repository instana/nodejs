/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const { spawnSync } = require('child_process');

const IMAGE_PATTERN = /^[a-z0-9][\w./:@-]*$/i;
const PLATFORM_PATTERN = /^linux\/(amd64|arm64|s390x|ppc64le)$/;

/**
 * @param {string} image
 * @param {string | undefined} platform
 */
function assertValid(image, platform) {
  if (!IMAGE_PATTERN.test(image)) {
    throw new Error(`Invalid image reference: ${image}`);
  }
  if (platform && !PLATFORM_PATTERN.test(platform)) {
    throw new Error(`Invalid platform: ${platform}`);
  }
}

/**
 * Pulls the image if it is not available locally. This is the only step that needs network access in the container
 * stage, the test containers themselves run with `--network none`.
 *
 * @param {string} image
 * @param {string | undefined} platform
 */
function ensureImage(image, platform) {
  assertValid(image, platform);
  const platformArgs = platform ? ['--platform', platform] : [];
  const inspect = spawnSync('docker', ['image', 'inspect', ...platformArgs, image], { stdio: 'ignore' });
  if (inspect.status === 0) {
    return;
  }
  console.log(`  pulling ${image} ${platform || ''}`);
  const pull = spawnSync('docker', ['pull', '--quiet', ...platformArgs, image], { encoding: 'utf8' });
  if (pull.status !== 0) {
    throw new Error(`docker pull ${image} failed: ${String(pull.stderr).trim()}`);
  }
}

/**
 * Runs a command in a hardened container: non-root, read-only root filesystem, no capabilities, no network. The staged
 * directory is mounted read-only and copied into an in-memory working directory, /tmp is an in-memory directory as
 * well. Nothing outside of those two tmpfs mounts is writable, and nothing is left behind afterwards.
 *
 * @param {{ image: string, platform?: string, stageDir: string, command: string[], timeoutMs?: number }} opts
 * @returns {{ status: number | null, stdout: string, stderr: string, timedOut: boolean }}
 */
function runHardened({ image, platform, stageDir, command, timeoutMs = 120000 }) {
  assertValid(image, platform);
  const name = `system-matrix-test-${process.pid}-${Date.now()}`;

  const args = [
    'run',
    '--rm',
    '--name',
    name,
    ...(platform ? ['--platform', platform] : []),
    '--user',
    '1001',
    '--network',
    'none',
    '--read-only',
    '--cap-drop',
    'ALL',
    '--security-opt',
    'no-new-privileges',
    '--pids-limit',
    '256',
    '--memory',
    '768m',
    '--tmpfs',
    '/tmp:rw,exec,nosuid,nodev,size=128m,uid=1001,gid=1001,mode=1777',
    '--tmpfs',
    '/work:rw,exec,nosuid,nodev,size=512m,uid=1001,gid=1001,mode=0755',
    '-v',
    `${stageDir}:/stage:ro`,
    '-w',
    '/work',
    '--entrypoint',
    '/bin/sh',
    image,
    '-c',
    'cp -R /stage/. /work/ && exec "$@"',
    'sh',
    ...command
  ];

  const res = spawnSync('docker', args, { encoding: 'utf8', timeout: timeoutMs, maxBuffer: 16 * 1024 * 1024 });
  const timedOut = Boolean(res.error && res.error.code === 'ETIMEDOUT');
  if (timedOut) {
    spawnSync('docker', ['rm', '-f', name], { stdio: 'ignore' });
  }
  return { status: res.status, stdout: res.stdout || '', stderr: res.stderr || '', timedOut };
}

/**
 * Preflight: checks that Docker answers and that a container for the given platform can be started at all. Starting a
 * foreign architecture needs QEMU (binfmt) on the Docker host, which cannot be set up without a privileged container.
 * That is why it is only detected and reported here, never installed.
 *
 * @param {string} image
 * @param {string} platform
 * @returns {{ ok: boolean, hint?: string }}
 */
function probePlatform(image, platform) {
  assertValid(image, platform);
  const res = spawnSync(
    'docker',
    [
      'run',
      '--rm',
      '--platform',
      platform,
      '--user',
      '1001',
      '--network',
      'none',
      '--read-only',
      '--cap-drop',
      'ALL',
      '--security-opt',
      'no-new-privileges',
      '--entrypoint',
      '/bin/true',
      image
    ],
    { encoding: 'utf8', timeout: 120000 }
  );
  if (res.status === 0) {
    return { ok: true };
  }
  if (/exec format error/i.test(String(res.stderr))) {
    const arch = platform.split('/')[1].replace('amd64', 'x86_64').replace('arm64', 'aarch64');
    return {
      ok: false,
      hint:
        `no emulator for ${platform} on this Docker host. Register it once with: ` +
        `docker run --privileged --rm tonistiigi/binfmt --install ${platform.split('/')[1]} (${arch})`
    };
  }
  return { ok: false, hint: `container for ${platform} did not start: ${String(res.stderr).trim().split('\n').pop()}` };
}

/**
 * @returns {{ ok: boolean, hint?: string, version?: string }}
 */
function probeDocker() {
  const res = spawnSync('docker', ['version', '--format', '{{.Server.Version}}'], { encoding: 'utf8', timeout: 20000 });
  if (res.status === 0) {
    return { ok: true, version: String(res.stdout).trim() };
  }
  return { ok: false, hint: 'Docker is not reachable. Start Docker (Desktop) and run again.' };
}

module.exports = { ensureImage, runHardened, probePlatform, probeDocker };
