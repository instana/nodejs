/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

/**
 * Catalog of the systems that feature specs can run on. It follows the table "Supported processor architectures and
 * operating systems" of the Instana Node.js collector (Support information):
 *
 *   x86_64 (AMD64)      Linux, macOS, Windows, FreeBSD
 *   AArch64 (ARM64)     Linux, macOS, Windows, FreeBSD
 *   IBM Z (s390x)       Linux on IBM Z, z/OS
 *   IBM Power (ppc64)   AIX
 *   IBM Power (ppc64le) Linux on Power
 *   Power ISA           IBM i
 *
 * Nothing else is in the catalog. Specs pick systems by id or by tag, so a new system only has to be added here once.
 *
 *  - id         unique name, used for `--system`
 *  - os, arch   as reported by Node.js (`process.platform`, `process.arch`)
 *  - abi        Node.js module ABI (`process.versions.modules`) of the Node.js major version
 *  - tags       free labels a spec can select on: `node<major>`, the operating system, the architecture
 *
 * Systems with an image are executed in a container. Red Hat images only (security policy, registry.access.redhat.com):
 *
 *  - image      image reference, the tag is resolved when the image is pulled
 *  - platform   CPU architecture of the container. Everything that differs from the host is emulated (slow). Other
 *               architectures than the one of the host need QEMU (binfmt) on the Docker host.
 *
 * Systems with `backend: 'qemu-windows'` run in a Windows VM (lib/qemu-windows.js), `nodeMajor` is the Node.js version.
 *
 * Systems with `container: false` cannot be executed here (Windows ARM64 with Node.js 18, macOS, FreeBSD, z/OS, AIX,
 * IBM i). The runner can only check statically whether a precompiled add-on exists for them. A missing add-on is a
 * failure, and a system that cannot be executed never counts as passed (`NOT RUN`).
 *
 */

const NODE_ABI = { 18: '108', 20: '115', 22: '127', 24: '137', 26: '147' };

const IMAGES = [
  { node: 18, image: 'registry.access.redhat.com/ubi9/nodejs-18-minimal:latest', name: 'ubi9' },
  { node: 20, image: 'registry.access.redhat.com/ubi9/nodejs-20-minimal:latest', name: 'ubi9' },
  { node: 22, image: 'registry.access.redhat.com/ubi9/nodejs-22-minimal:latest', name: 'ubi9' },
  { node: 24, image: 'registry.access.redhat.com/ubi10/nodejs-24-minimal:latest', name: 'ubi10' },
  { node: 26, image: 'registry.access.redhat.com/ubi10/nodejs-26-minimal:latest', name: 'ubi10' }
];

const LINUX_ARCHITECTURES = [
  { tag: 'arm64', arch: 'arm64', platform: 'linux/arm64' },
  { tag: 'x64', arch: 'x64', platform: 'linux/amd64' },
  { tag: 's390x', arch: 's390x', platform: 'linux/s390x' },
  { tag: 'ppc64le', arch: 'ppc64', platform: 'linux/ppc64le' }
];

// https://www.ibm.com/docs/en/instana-observability/standard/1.0.323?topic=nodejs-support-information
const WITHOUT_CONTAINER = [
  // macOS: disabled for now. Docker cannot run it (containers are Linux), it would have to run natively on the host.
  // { id: 'macos-x64', os: 'darwin', arch: 'x64' },
  // { id: 'macos-arm64', os: 'darwin', arch: 'arm64' },
  { id: 'freebsd-x64', os: 'freebsd', arch: 'x64' },
  { id: 'freebsd-arm64', os: 'freebsd', arch: 'arm64' },
  { id: 'zos-s390x', os: 'os390', arch: 's390x' },
  { id: 'aix-ppc64', os: 'aix', arch: 'ppc64' },
  { id: 'ibmi-ppc64', os: 'aix', arch: 'ppc64' }
];

const systems = [];

// Windows runs in one Windows 11 ARM64 VM under QEMU (lib/qemu-windows.js), every Node.js version is installed next to
// the others. x64 runs through the emulation of Windows 11 ARM64. Node.js 18 has no official Windows ARM64 build, that
// combination can only be checked statically.
['x64', 'arm64'].forEach(arch => {
  Object.keys(NODE_ABI).forEach(node => {
    const base = {
      id: `windows-${arch}-node${node}`,
      os: 'win32',
      arch,
      abi: NODE_ABI[node],
      tags: [`node${node}`, `windows-${arch}`, 'win32', 'windows', arch]
    };
    if (arch === 'arm64' && node === '18') {
      systems.push({
        ...base,
        container: false,
        notRunReason: 'there is no official Node.js 18 build for Windows ARM64'
      });
    } else {
      systems.push({ ...base, backend: 'qemu-windows', nodeMajor: node, tags: [...base.tags, 'vm'] });
    }
  });
});

LINUX_ARCHITECTURES.forEach(a => {
  IMAGES.forEach(({ node, image, name }) => {
    systems.push({
      id: `${name}-node${node}-${a.tag}`,
      os: 'linux',
      arch: a.arch,
      libc: 'glibc',
      abi: NODE_ABI[node],
      image,
      platform: a.platform,
      tags: [`node${node}`, 'linux', 'glibc', a.tag]
    });
  });
});

WITHOUT_CONTAINER.forEach(n => {
  Object.keys(NODE_ABI).forEach(node => {
    systems.push({
      id: `${n.id}-node${node}`,
      os: n.os,
      arch: n.arch,
      abi: NODE_ABI[node],
      container: false,
      tags: [`node${node}`, n.id, n.os]
    });
  });
});

/**
 * @param {string[]} selectors ids or tags, empty selects everything
 * @returns {typeof systems}
 */
function select(selectors) {
  if (!selectors || !selectors.length) {
    return systems;
  }
  return systems.filter(s => selectors.some(sel => s.id === sel || s.tags.includes(sel)));
}

module.exports = { systems, select };
