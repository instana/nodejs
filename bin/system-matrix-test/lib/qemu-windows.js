/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn, spawnSync } = require('child_process');

/**
 * Backend for Windows: a Windows 11 ARM64 virtual machine under QEMU (hvf accelerated on Apple silicon), reached over
 * SSH. Docker cannot do that, there is no Windows kernel in a Linux container and Docker Desktop on macOS has no KVM.
 *
 * Everything is set up automatically on the first run: QEMU (Homebrew), disk, UEFI variables, an SSH key
 * pair, an unattended Windows installation (lib/windows/autounattend.xml, lib/windows/setup.ps1: local user, Node.js,
 * OpenSSH server, key authentication only). Only the Windows ISO cannot be fetched without the browser (Microsoft
 * requires a license confirmation, scripts get HTTP 403): it is downloaded from SYSTEM_MATRIX_TEST_WINDOWS_ISO_URL, or
 * has to be placed in the VM directory.
 *
 * The VM runs headless. For the test runs the guest has no outbound network (`restrict=on`), only the SSH port on
 * 127.0.0.1 is forwarded. The one-time installation needs internet access in the guest (Node.js, OpenSSH).
 *
 * Settings: SYSTEM_MATRIX_TEST_VM_DIR (default ~/vm/win11), SYSTEM_MATRIX_TEST_WINDOWS_USER (default smt),
 * SYSTEM_MATRIX_TEST_WINDOWS_NODE_MAJOR (default 22). The generated password only exists inside of the temporary
 * answer ISO and is never stored. Delete the VM directory to start from scratch.
 */

const vmDir = process.env.SYSTEM_MATRIX_TEST_VM_DIR || path.join(os.homedir(), 'vm', 'win11');
const vmUser = process.env.SYSTEM_MATRIX_TEST_WINDOWS_USER || 'smt';
const nodeMajor = process.env.SYSTEM_MATRIX_TEST_WINDOWS_NODE_MAJOR || '22';
const sshPort = 2222;
const files = {
  disk: path.join(vmDir, 'win11-arm64.qcow2'),
  vars: path.join(vmDir, 'efi-vars.fd'),
  iso: path.join(vmDir, 'Win11_ARM64.iso'),
  virtio: path.join(vmDir, 'virtio-win.iso'),
  installed: path.join(vmDir, '.installed'),
  key: path.join(vmDir, 'id_ed25519'),
  knownHosts: path.join(vmDir, 'known_hosts'),
  monitor: path.join(vmDir, 'monitor.sock'),
  vmPid: path.join(vmDir, 'qemu.pid'),
  screen: path.join(vmDir, 'screen.png')
};

// Stable VirtIO drivers of the Fedora project. Windows has no driver for the paravirtualized network card, setup.ps1
// installs NetKVM from this ISO before anything is downloaded in the guest.
const VIRTIO_URL = 'https://fedorapeople.org/groups/virt/virtio-win/direct-downloads/stable-virtio/virtio-win.iso';

const ISO_URL_PATTERN = /^https:\/\/[\w.-]+\.(microsoft\.com|windows\.net|azureedge\.net)\/[^\s"'`<>]+$/;

/**
 * Downloads the ISO from the (time limited) link that was copied from Microsoft's download page. Resumes a partial
 * download. The link has to be HTTPS on a Microsoft host, an optional SHA-256 checksum is verified.
 *
 * @returns {string | null} problem, or null if the ISO is there
 */
function downloadIso() {
  const url = process.env.SYSTEM_MATRIX_TEST_WINDOWS_ISO_URL;
  if (!url) {
    return (
      'set SYSTEM_MATRIX_TEST_WINDOWS_ISO_URL to the "Windows 11 (ARM64) ISO" link from ' +
      'https://www.microsoft.com/software-download/windows11arm64 (the page blocks scripts, copy the link in the ' +
      `browser, it is valid for about 24 hours). The ISO is then downloaded to ${files.iso} automatically`
    );
  }
  if (!ISO_URL_PATTERN.test(url)) {
    return 'SYSTEM_MATRIX_TEST_WINDOWS_ISO_URL must be an https link on a Microsoft host';
  }
  const partial = `${files.iso}.part`;
  log(`[1/4] downloading the Windows ISO (about 8 GB) to ${files.iso}`);
  const res = spawnSync(
    'curl',
    [
      '--fail',
      '--location',
      '--proto',
      '=https',
      '--tlsv1.2',
      '--continue-at',
      '-',
      '--retry',
      '3',
      '-o',
      partial,
      url
    ],
    { stdio: ['ignore', 'inherit', 'inherit'] }
  );
  if (res.status !== 0) {
    return `the ISO download failed (curl exit ${res.status}), the link is probably expired, copy a new one`;
  }
  const expected = (process.env.SYSTEM_MATRIX_TEST_WINDOWS_ISO_SHA256 || '').toLowerCase();
  if (expected) {
    const sum = spawnSync('shasum', ['-a', '256', partial], { encoding: 'utf8' });
    if (sum.status !== 0 || sum.stdout.split(' ')[0].toLowerCase() !== expected) {
      fs.rmSync(partial, { force: true });
      return 'the SHA-256 of the downloaded ISO does not match SYSTEM_MATRIX_TEST_WINDOWS_ISO_SHA256';
    }
  }
  fs.renameSync(partial, files.iso);
  return null;
}

function which(cmd) {
  const res = spawnSync('which', [cmd], { encoding: 'utf8' });
  return res.status === 0 ? res.stdout.trim() : null;
}

function brewPrefix() {
  const res = spawnSync('brew', ['--prefix'], { encoding: 'utf8' });
  return res.status === 0 ? res.stdout.trim() : '/opt/homebrew';
}

function log(message) {
  console.log(`Windows VM: ${message}`);
}

function diskGb() {
  return (fs.statSync(files.disk).size / 1024 ** 3).toFixed(1);
}

function sshdAnswers() {
  const res = spawnSync('nc', ['-w', '2', '127.0.0.1', String(sshPort)], {
    input: '',
    encoding: 'utf8',
    timeout: 5000
  });
  return typeof res.stdout === 'string' && res.stdout.startsWith('SSH-');
}

function sleep(seconds) {
  spawnSync('sleep', [String(seconds)]);
}

function alive(pidFile) {
  try {
    process.kill(Number(fs.readFileSync(pidFile, 'utf8')), 0);
    return true;
  } catch (e) {
    return false;
  }
}

/**
 * Checks and sets up everything except the Windows installation itself.
 *
 * @returns {{ ready: boolean, todo: string[] }}
 */
function prepareHost() {
  const todo = [];

  if (process.platform !== 'darwin' || process.arch !== 'arm64') {
    return { ready: false, todo: ['the Windows VM backend is only implemented for macOS on Apple silicon'] };
  }
  if (!which('brew')) {
    return { ready: false, todo: ['install Homebrew (https://brew.sh), it is used to install QEMU'] };
  }
  if (!which('qemu-system-aarch64')) {
    log('installing QEMU with Homebrew');
    if (spawnSync('brew', ['install', 'qemu'], { stdio: 'inherit' }).status !== 0) {
      return { ready: false, todo: ['brew install qemu failed'] };
    }
  }

  if (!fs.existsSync(files.disk)) {
    log(`creating disk ${files.disk} (100G, sparse)`);
    spawnSync('qemu-img', ['create', '-f', 'qcow2', files.disk, '100G'], { stdio: 'ignore' });
  }
  if (!fs.existsSync(files.vars)) {
    const code = path.join(brewPrefix(), 'share', 'qemu', 'edk2-aarch64-code.fd');
    fs.writeFileSync(files.vars, Buffer.alloc(fs.statSync(code).size));
  }
  if (!fs.existsSync(files.key)) {
    log('creating the SSH key pair for the VM');
    spawnSync('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', 'system-matrix-test', '-f', files.key], {
      stdio: 'ignore'
    });
  }
  if (!fs.existsSync(files.installed) && !fs.existsSync(files.iso)) {
    const problem = downloadIso();
    if (problem) {
      todo.push(problem);
    }
  }
  if (!fs.existsSync(files.installed) && !fs.existsSync(files.virtio)) {
    log(`downloading the VirtIO drivers to ${files.virtio}`);
    const res = spawnSync(
      'curl',
      ['--fail', '--location', '--proto', '=https', '--tlsv1.2', '--retry', '3', '-o', files.virtio, VIRTIO_URL],
      { stdio: ['ignore', 'inherit', 'inherit'] }
    );
    if (res.status !== 0) {
      fs.rmSync(files.virtio, { force: true });
      todo.push(`the VirtIO driver download from ${VIRTIO_URL} failed`);
    }
  }
  return { ready: todo.length === 0, todo };
}

/**
 * @param {{ install: boolean, answerIso?: string }} opts
 * @returns {string[]}
 */
function qemuArgs({ install, answerIso }) {
  const share = path.join(brewPrefix(), 'share', 'qemu');
  const cdrom = (file, id) => [
    '-drive',
    `file=${file},media=cdrom,if=none,id=${id},readonly=on`,
    '-device',
    `usb-storage,drive=${id}`
  ];
  const args = [
    '-daemonize',
    '-pidfile',
    files.vmPid,
    '-monitor',
    `unix:${files.monitor},server,nowait`,
    '-display',
    'none',
    '-machine',
    'virt',
    '-accel',
    'hvf',
    '-cpu',
    'host',
    '-m',
    '8G',
    '-smp',
    '4',
    '-drive',
    `if=pflash,format=raw,readonly=on,file=${path.join(share, 'edk2-aarch64-code.fd')}`,
    '-drive',
    `if=pflash,format=raw,file=${files.vars}`,
    '-device',
    'ramfb',
    '-device',
    'qemu-xhci',
    '-device',
    'usb-kbd',
    '-device',
    'usb-tablet',
    '-drive',
    `file=${files.disk},if=none,id=disk0,format=qcow2`,
    '-device',
    'nvme,drive=disk0,serial=win11disk',
    '-netdev',
    `user,id=n0,${install ? '' : 'restrict=on,'}hostfwd=tcp:127.0.0.1:${sshPort}-:22`,
    '-device',
    'virtio-net-pci,netdev=n0'
  ];
  if (install) {
    args.push(...cdrom(files.iso, 'cd0'), ...cdrom(files.virtio, 'cd1'), ...cdrom(answerIso, 'cd2'));
  }
  return args;
}

/**
 * A VM that is left over from an earlier or a parallel run would block the disk and the SSH port. It is stopped first:
 * `quit` over the monitor, then SIGTERM, then SIGKILL. The pid is only signalled if the process really is our QEMU
 * (same disk image on its command line), a stale pid file must never hit an unrelated process.
 */
function stopStaleVm() {
  if (!alive(files.vmPid)) {
    return;
  }
  const pid = Number(fs.readFileSync(files.vmPid, 'utf8'));
  const cmd = spawnSync('ps', ['-o', 'command=', '-p', String(pid)], { encoding: 'utf8' }).stdout || '';
  if (!cmd.includes('qemu-system-aarch64') || !cmd.includes(files.disk)) {
    fs.rmSync(files.vmPid, { force: true });
    return;
  }
  log(`a VM is still running (pid ${pid}), stopping it first`);
  const steps = [
    () => monitor("echo 'quit'", 10000),
    () => process.kill(pid, 'SIGTERM'),
    () => process.kill(pid, 'SIGKILL')
  ];
  steps.some(step => {
    try {
      step();
    } catch (e) {
      // already gone
    }
    for (let i = 0; i < 10 && alive(files.vmPid); i++) {
      sleep(1);
    }
    return !alive(files.vmPid);
  });
  if (alive(files.vmPid)) {
    throw new Error(`could not stop the running VM (pid ${pid})`);
  }
}

function startVm(opts) {
  stopStaleVm();
  fs.rmSync(files.monitor, { force: true });
  const qemu = spawnSync('qemu-system-aarch64', qemuArgs(opts), { encoding: 'utf8' });
  if (qemu.status !== 0) {
    throw new Error(`QEMU failed to start: ${qemu.stderr.trim()}`);
  }
}

function monitor(commands, timeoutMs) {
  return spawnSync('sh', ['-c', `(${commands}) | nc -U ${files.monitor} -w 3`], {
    encoding: 'utf8',
    timeout: timeoutMs
  });
}

function screenshot() {
  monitor(`echo 'screendump ${files.screen} -f png'`, 10000);
}

function stopVm() {
  const deadline = Date.now() + 120000;
  while (alive(files.vmPid) && Date.now() < deadline) {
    sleep(2);
  }
  if (alive(files.vmPid)) {
    monitor("echo 'quit'", 10000);
    sleep(2);
  }
}

const sshOptions = [
  '-i',
  files.key,
  '-o',
  'IdentitiesOnly=yes',
  '-o',
  'BatchMode=yes',
  '-o',
  'StrictHostKeyChecking=accept-new',
  '-o',
  `UserKnownHostsFile=${files.knownHosts}`,
  '-o',
  'ConnectTimeout=5'
];

function scp(localDir, remoteDir) {
  return spawnSync('scp', ['-r', '-P', String(sshPort), ...sshOptions, localDir, `${vmUser}@127.0.0.1:${remoteDir}`], {
    encoding: 'utf8',
    timeout: 300000
  });
}

function ssh(command, timeoutMs) {
  return spawnSync('ssh', ['-p', String(sshPort), ...sshOptions, `${vmUser}@127.0.0.1`, command], {
    encoding: 'utf8',
    timeout: timeoutMs
  });
}

/**
 * @param {number} timeoutMs
 * @param {(elapsedSeconds: number) => void} [onWait]
 * @returns {boolean}
 */
function waitForSsh(timeoutMs, onWait) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (!alive(files.vmPid)) {
      return false;
    }
    if (ssh('type C:\\setup-done.txt && node -v', 15000).status === 0) {
      return true;
    }
    if (onWait) {
      onWait(Math.round((Date.now() - started) / 1000));
    }
    sleep(15);
  }
  return false;
}

/**
 * Unattended Windows installation: builds a small ISO with the answer file and the setup script, boots the Windows
 * installer from the ISO, waits until the guest answers on SSH with Node.js installed, then shuts the VM down.
 */
function installWindows() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'system-matrix-test-answer-'));
  const answerIso = path.join(tmp, 'answer.iso');
  let listener;
  try {
    const password = `${crypto.randomBytes(18).toString('base64url')}aA1!`;
    const pubKey = fs.readFileSync(`${files.key}.pub`, 'utf8').trim();
    const src = path.join(__dirname, 'windows');
    const progressPort = 20000 + crypto.randomInt(20000);
    const progressToken = crypto.randomBytes(16).toString('hex');
    const content = file =>
      fs
        .readFileSync(path.join(src, file), 'utf8')
        .replace(/@@USER@@/g, vmUser)
        .replace(/@@PASSWORD@@/g, password)
        .replace(/@@PUBKEY@@/g, pubKey)
        .replace(/@@NODE_MAJOR@@/g, nodeMajor)
        .replace(/@@PORT@@/g, String(progressPort))
        .replace(/@@TOKEN@@/g, progressToken);
    const mediaDir = path.join(tmp, 'media');
    fs.mkdirSync(mediaDir);
    fs.writeFileSync(path.join(mediaDir, 'autounattend.xml'), content('autounattend.xml'), { mode: 0o600 });
    fs.writeFileSync(path.join(mediaDir, 'setup.ps1'), content('setup.ps1'), { mode: 0o600 });
    const iso = spawnSync(
      'hdiutil',
      ['makehybrid', '-iso', '-joliet', '-default-volume-name', 'ANSWER', '-o', answerIso, mediaDir],
      { encoding: 'utf8' }
    );
    if (iso.status !== 0) {
      throw new Error(`could not create the answer ISO: ${iso.stderr}`);
    }

    log(`[2/4] answer media created (user ${vmUser}, Node.js ${nodeMajor})`);
    log('[3/4] installing Windows 11 unattended, then Node.js and OpenSSH inside of the VM (usually 20-40 min)');
    log('      steps: Windows setup, reboots, first logon script (downloads Node.js, installs OpenSSH), sshd is up');
    listener = spawn(process.execPath, [path.join(src, 'progress-listener.js'), String(progressPort), progressToken], {
      stdio: ['ignore', 'inherit', 'inherit']
    });
    startVm({ install: true, answerIso });
    // The installer medium asks "Press any key to boot from CD or DVD", nobody is there to press it.
    // Only for the first seconds: later the setup window is up and Enter would press its focused "Cancel" button.
    for (let i = 0; i < 12; i++) {
      monitor("echo 'sendkey ret'", 10000);
      sleep(1);
    }
    let lastReport = 0;
    const ok = waitForSsh(90 * 60 * 1000, elapsed => {
      screenshot();
      if (elapsed - lastReport >= 30) {
        lastReport = elapsed;
        const mins = Math.floor(elapsed / 60);
        const secs = String(elapsed % 60).padStart(2, '0');
        // The disk size is only a rough indicator: Windows setup grows it to about 15 GB, the rest happens afterwards.
        log(`      ${mins}:${secs} elapsed, disk ${diskGb()} GB, sshd ${sshdAnswers() ? 'is up' : 'not up yet'}`);
      }
    });
    if (!ok) {
      screenshot();
      throw new Error(`the Windows installation did not finish or the VM stopped, last screen: ${files.screen}`);
    }
    log('[4/4] installation done, Node.js answers over SSH, shutting the VM down');
    ssh('shutdown /s /t 0', 15000);
    stopVm();
    fs.writeFileSync(files.installed, `${new Date().toISOString()}\n`);
    log('installed, the next runs reuse it');
  } finally {
    if (listener) {
      listener.kill('SIGTERM');
    }
    if (alive(files.vmPid)) {
      monitor("echo 'quit'", 10000);
      stopVm();
    }
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/**
 * Makes the Windows VM ready: host tools, disk, keys and, once, the Windows installation.
 *
 * @returns {{ ready: boolean, todo: string[] }}
 */
function prepareVm() {
  const state = prepareHost();
  if (!state.ready || fs.existsSync(files.installed)) {
    return state;
  }
  try {
    installWindows();
  } catch (e) {
    return { ready: false, todo: [e.message] };
  }
  return state;
}

let vmUp = false;
let uploadedDir = null;

/**
 * Starts the VM headless and waits for SSH. The VM is started once and stays up for the whole run, see shutdownVm.
 *
 * @returns {string | null} problem, null if the VM is up
 */
function bootVm() {
  if (vmUp) {
    return null;
  }
  log('booting the VM');
  startVm({ install: false });
  if (!waitForSsh(300000)) {
    return 'the Windows VM did not answer on SSH within 5 minutes';
  }
  vmUp = true;
  return null;
}

/**
 * Shuts the VM down. Called at the end of a run, also after a failed boot or an interrupt.
 */
function shutdownVm() {
  if (!vmUp && !alive(files.vmPid)) {
    return;
  }
  log('shutting the VM down');
  ssh('shutdown /s /t 0', 15000);
  stopVm();
  vmUp = false;
  uploadedDir = null;
}

function curl(args, opts = {}) {
  return spawnSync(
    'curl',
    ['--fail', '--silent', '--show-error', '--location', '--proto', '=https', '--tlsv1.2', ...args],
    {
      encoding: 'utf8',
      timeout: 300000,
      ...opts
    }
  );
}

/**
 * Downloads the official Node.js zip for Windows on the host (HTTPS, SHA256 checked against SHASUMS256.txt of the same
 * release). The guest has no network during the test runs.
 *
 * @returns {{ file?: string, version?: string, problem?: string }}
 */
function fetchNodeZip(arch, major) {
  const base = `https://nodejs.org/dist/latest-v${major}.x`;
  const sums = curl([`${base}/SHASUMS256.txt`]);
  if (sums.status !== 0) {
    return { problem: `could not download ${base}/SHASUMS256.txt: ${sums.stderr.trim()}` };
  }
  const entry = sums.stdout
    .split('\n')
    .map(line => line.trim().split(/\s+/))
    .find(([, name]) => name && name.endsWith(`-win-${arch}.zip`));
  if (!entry) {
    return { problem: `there is no official Node.js ${major} build for Windows ${arch}` };
  }
  const [hash, name] = entry;
  const cacheDir = path.join(vmDir, 'node');
  fs.mkdirSync(cacheDir, { recursive: true });
  const file = path.join(cacheDir, name);
  const checksum = () => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  if (!fs.existsSync(file) || checksum() !== hash) {
    log(`downloading ${name}`);
    const zip = curl(['-o', file, `${base}/${name}`]);
    if (zip.status !== 0) {
      fs.rmSync(file, { force: true });
      return { problem: `could not download ${name}: ${zip.stderr.trim()}` };
    }
    if (checksum() !== hash) {
      fs.rmSync(file, { force: true });
      return { problem: `checksum mismatch for ${name}` };
    }
  }
  return { file, version: name.replace(/^node-|-win-.*$/g, '') };
}

/**
 * Makes sure that Node.js <major> for <arch> is installed in the guest under C:\node\<arch>\<major>. Windows 11 ARM64
 * runs x64 programs through its built-in emulation, that is how the x64 versions run in this VM.
 *
 * @returns {{ node?: string, problem?: string }}
 */
function ensureNode(arch, major) {
  const dir = `C:\\node\\${arch}\\${major}`;
  const node = `${dir}\\node.exe`;
  if (ssh(`dir ${node}`, 30000).status === 0) {
    return { node };
  }
  const fetched = fetchNodeZip(arch, major);
  if (fetched.problem) {
    return { problem: fetched.problem };
  }
  log(`installing Node.js ${fetched.version} (${arch}) in the VM`);
  const remoteZip = `node-${arch}-${major}.zip`;
  const upload = scp(fetched.file, remoteZip);
  if (upload.status !== 0) {
    return { problem: `copying Node.js into the VM failed: ${upload.stderr}` };
  }
  const unpack = ssh(`mkdir ${dir} && tar -xf ${remoteZip} --strip-components=1 -C ${dir} && del ${remoteZip}`, 300000);
  if (unpack.status !== 0 || ssh(`${node} -v`, 60000).status !== 0) {
    return { problem: `Node.js ${major} (${arch}) does not run in the VM: ${(unpack.stderr || '').trim()}` };
  }
  return { node };
}

/**
 * Copies the staged install into the VM (once per stage), runs the command with the requested Node.js there and
 * returns the result. The VM stays up until shutdownVm.
 *
 * @param {{ uploadDir: string, arch: string, nodeMajor: string, args: string[], timeoutMs?: number }} opts
 * @returns {{ status: number | null, stdout: string, stderr: string, timedOut: boolean }}
 */
function runInVm({ uploadDir, arch, nodeMajor: major, args, timeoutMs = 600000 }) {
  const failed = stderr => ({ status: null, stdout: '', stderr, timedOut: false });
  const bootProblem = bootVm();
  if (bootProblem) {
    return { ...failed(bootProblem), timedOut: true };
  }
  const installed = ensureNode(arch, major);
  if (installed.problem) {
    return failed(installed.problem);
  }
  if (uploadedDir !== uploadDir) {
    log('copying the staged install into the VM');
    ssh('rmdir /s /q ftm-stage', 30000);
    const upload = scp(uploadDir, 'ftm-stage');
    if (upload.status !== 0) {
      return failed(`copying into the VM failed: ${upload.stderr}`);
    }
    uploadedDir = uploadDir;
  }
  const command = `${installed.node} ${args.join(' ')}`;
  log(`running: ${command}`);
  const res = ssh(`cd ftm-stage && ${command}`, timeoutMs);
  return {
    status: res.status,
    stdout: res.stdout || '',
    stderr: res.stderr || '',
    timedOut: Boolean(res.error && res.error.code === 'ETIMEDOUT')
  };
}

if (require.main === module) {
  const command = process.argv[2];
  if (command === 'install') {
    const state = prepareHost();
    if (!state.ready) {
      state.todo.forEach(t => console.error(t));
      process.exit(1);
    }
    installWindows();
  } else if (command === 'screenshot') {
    screenshot();
    console.log(files.screen);
  }
}

module.exports = { prepareVm, runInVm, shutdownVm, files, stopStaleVm };
