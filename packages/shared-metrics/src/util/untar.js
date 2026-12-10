/*
 * (c) Copyright IBM Corp. 2026
 */

/* eslint-disable no-bitwise */
// Bitwise operations are required to read tar header fields (file modes, GNU base-256 numbers).

'use strict';

const zlib = require('zlib');
const path = require('path');
const { promisify } = require('util');
const { uninstrumentedFs: fs } = require('@instana/core');

const gunzip = promisify(zlib.gunzip);

const BLOCK = 512;
// Upper bound for the decompressed archive size (protection against decompression bombs). The shipped archives are
// well below 1 MB.
const MAX_UNCOMPRESSED_SIZE = 50 * 1024 * 1024;

/**
 * Minimal replacement for `tar.x({ cwd, file })` for the precompiled native add-on archives (.tar.gz) that are shipped
 * with this package. It is used as a fallback when the optional "tar" npm package is not available (tar@8 requires
 * Node.js >= 22, older tar versions had a lot of CVEs) and only supports what we need:
 *
 * - regular files and directories (ustar, PAX extended headers and GNU long names)
 * - hard links are materialized as copies, symbolic links are skipped (they only occur as build leftovers)
 * - entries which would end up outside of `cwd` are rejected
 *
 * Known node-tar advisories (GHSA ids, checked against the npm advisory database for tar@7.x) and why they do not
 * apply to this implementation. If you change this file, make sure these properties still hold (see untar_test.js).
 *
 * - Hard link path traversal / link target escape / drive-relative linkpath
 *   (GHSA-34x7-hfp2-rc4v, GHSA-83g3-92jg-28cx, GHSA-qffp-2rhf-9h96):
 *   entry name and hard link target both go through `resolveInside`, which rejects absolute paths, drive letters,
 *   NUL bytes and anything resolving outside of `cwd`. Hard links are copied, never created as links.
 * - Symlink poisoning / containment bypass / escape via `..`, backslash or drive-relative linkpath
 *   (GHSA-8qq5-rm4j-mr97, GHSA-9ppj-qmqm-q256, GHSA-mhqm-9wj8-w7r4, GHSA-hqgx-p3r3-2cfg, GHSA-gvrf-jx37-rjv5):
 *   symbolic links are never created, so there is nothing that a later entry could be written through.
 * - PAX size applied to GNU/PAX meta headers, file smuggling / parser differential
 *   (GHSA-vmf3-w455-68vh, GHSA-qv2w-fc3h-pm27, GHSA-p96f-8xj2-g85p):
 *   a PAX `size` record only applies to the next real entry (see `isMetaHeader`).
 * - Invalid sizes: negative, non-finite (Infinity/NaN), endless loops
 *   (GHSA-ph3c-p786-j4rp, GHSA-8x88-c5mf-7j5w):
 *   sizes must be safe, non-negative integers within the archive, otherwise extraction aborts.
 * - NUL bytes in names and PAX path/linkpath records, PAX type confusion
 *   (GHSA-wpwg-r92p-fjjh, GHSA-gvwx-54wh-qm9j, GHSA-w8wr-v893-vjvp):
 *   ustar/GNU names are cut at the first NUL, NUL in PAX paths is rejected by `resolveInside`, PAX values are
 *   always handled as strings.
 * - Newline injection in PAX records / global PAX header injection
 *   (GHSA-mpg7-vg3p-wc3m, GHSA-ffhw-4r4q-5cwv):
 *   PAX records are parsed by their length field only, global (`g`) headers are ignored.
 * - Decompression bombs / unbounded memory
 *   (GHSA-23hp-3jrh-7fpw, GHSA-9hmx-4f52-v64x, GHSA-9239-v992-p74f):
 *   the decompressed size is capped via `MAX_UNCOMPRESSED_SIZE`, entries are processed one after another and are
 *   never queued.
 * - Path reservation / `getDirs` / recursion DoS and the macOS Unicode ligature race
 *   (GHSA-7c32-79xj-j3jp, GHSA-xm6h-2993-3ch9, GHSA-5qxq-cgm8-6j7r, GHSA-343g-5v7x-x325, GHSA-r292-9mhp-454m,
 *   GHSA-r6q2-hw4h-h46w):
 *   there is no path reservation bookkeeping, member filter or concurrent extraction in this implementation.
 *
 * Not covered: the target directory (`os.tmpdir()/<module>`) is not protected against a pre-existing symlink created
 * by another local user. The archives are shipped with this package and are therefore trusted.
 *
 * @param {{ cwd: string, file: string }} opts
 * @returns {Promise<void>}
 */
exports.x = async function x({ cwd, file }) {
  const archive = await gunzip(await fs.promises.readFile(file), { maxOutputLength: MAX_UNCOMPRESSED_SIZE });
  const root = path.resolve(cwd);

  /** @type {Record<string, string>} */
  let paxHeaders = {};
  /** @type {string | null} */
  let longName = null;
  /** @type {string | null} */
  let longLinkName = null;
  let offset = 0;

  while (offset + BLOCK <= archive.length) {
    const header = archive.subarray(offset, offset + BLOCK);
    // two zero blocks mark the end of the archive
    if (header.every(byte => byte === 0)) {
      break;
    }

    if (!hasValidChecksum(header)) {
      throw new Error('Invalid tar header checksum.');
    }

    const type = String.fromCharCode(header[156] || 48);
    const isMetaHeader = type === 'x' || type === 'g' || type === 'L' || type === 'K';
    // A PAX "size" record only applies to the next real entry, never to meta headers (PAX/GNU long name). Applying it
    // to meta headers would lead to a parser differential (file smuggling).
    const size =
      !isMetaHeader && paxHeaders.size ? parseInt(paxHeaders.size, 10) : parseOctal(header.subarray(124, 136));
    if (!Number.isSafeInteger(size) || size < 0 || offset + BLOCK + size > archive.length) {
      throw new Error('Invalid or truncated tar archive.');
    }

    const body = archive.subarray(offset + BLOCK, offset + BLOCK + size);
    offset += BLOCK + Math.ceil(size / BLOCK) * BLOCK;

    if (type === 'x') {
      paxHeaders = Object.assign(paxHeaders, parsePax(body));
      continue;
    } else if (type === 'g') {
      // global PAX headers are not relevant for us
      continue;
    } else if (type === 'L') {
      longName = cString(body);
      continue;
    } else if (type === 'K') {
      longLinkName = cString(body);
      continue;
    }

    const name = paxHeaders.path || longName || entryName(header);
    const linkName = paxHeaders.linkpath || longLinkName || cString(header.subarray(157, 257));
    paxHeaders = {};
    longName = null;
    longLinkName = null;

    // macOS AppleDouble metadata files (._foo) are not needed
    if (path.basename(name).startsWith('._')) {
      continue;
    }

    if (type === '5') {
      // eslint-disable-next-line no-await-in-loop
      await fs.promises.mkdir(resolveInside(root, name), { recursive: true });
    } else if (type === '0' || type === '7') {
      const target = resolveInside(root, name);
      // eslint-disable-next-line no-await-in-loop
      await fs.promises.mkdir(path.dirname(target), { recursive: true });
      // eslint-disable-next-line no-await-in-loop
      await fs.promises.writeFile(target, body, { mode: parseOctal(header.subarray(100, 108)) & 0o777 });
    } else if (type === '1') {
      // Hard link to an entry that has already been extracted: copy it.
      const target = resolveInside(root, name);
      // eslint-disable-next-line no-await-in-loop
      await fs.promises.mkdir(path.dirname(target), { recursive: true });
      // eslint-disable-next-line no-await-in-loop
      await fs.promises.copyFile(resolveInside(root, linkName), target);
    }
    // all other types (symlinks, devices, ...) are intentionally ignored
  }
};

/**
 * Verifies the header checksum: the sum of all header bytes, with the checksum field itself counted as spaces. Some
 * old tar implementations calculated the sum with signed bytes, which is accepted as well.
 *
 * @param {Buffer} header
 * @returns {boolean}
 */
function hasValidChecksum(header) {
  const expected = parseOctal(header.subarray(148, 156));
  let unsigned = 0;
  let signed = 0;
  for (let i = 0; i < BLOCK; i++) {
    const byte = i >= 148 && i < 156 ? 0x20 : header[i];
    unsigned += byte;
    signed += byte > 127 ? byte - 256 : byte;
  }
  return expected === unsigned || expected === signed;
}

/**
 * @param {Buffer} buf
 * @returns {string}
 */
function cString(buf) {
  const end = buf.indexOf(0);
  return buf.toString('utf8', 0, end === -1 ? buf.length : end);
}

/**
 * @param {Buffer} buf
 * @returns {number}
 */
function parseOctal(buf) {
  // GNU base-256 encoding (high bit of the first byte is set), used for values that do not fit into the octal field.
  if (buf[0] & 0x80) {
    if (buf[0] & 0x40) {
      // negative values are not valid for sizes/modes
      return NaN;
    }
    let value = buf[0] & 0x3f;
    for (let i = 1; i < buf.length; i++) {
      value = value * 256 + buf[i];
    }
    return value;
  }
  return parseInt(cString(buf).trim() || '0', 8);
}

/**
 * @param {Buffer} header
 * @returns {string}
 */
function entryName(header) {
  const name = cString(header.subarray(0, 100));
  // The prefix field only exists in POSIX ustar ("ustar\0"), not in old GNU tar archives ("ustar  \0").
  const isPosix = header.toString('latin1', 257, 263) === 'ustar\0';
  const prefix = isPosix ? cString(header.subarray(345, 500)) : '';
  return prefix ? `${prefix}/${name}` : name;
}

/**
 * Parses PAX records of the form "<length> <key>=<value>\n".
 *
 * @param {Buffer} body
 * @returns {Record<string, string>}
 */
function parsePax(body) {
  /** @type {Record<string, string>} */
  const result = {};
  let pos = 0;
  while (pos < body.length) {
    const space = body.indexOf(0x20, pos);
    const length = parseInt(body.toString('utf8', pos, space), 10);
    if (space === -1 || !(length > 0) || pos + length > body.length) {
      throw new Error('Invalid PAX header in tar archive.');
    }
    const record = body.toString('utf8', space + 1, pos + length - 1);
    const eq = record.indexOf('=');
    if (eq > 0) {
      result[record.substring(0, eq)] = record.substring(eq + 1);
    }
    pos += length;
  }
  return result;
}

/**
 * Resolves an archive entry name against root and makes sure the result does not escape root.
 *
 * @param {string} root
 * @param {string} name
 * @returns {string}
 */
function resolveInside(root, name) {
  if (!name || name.includes('\0') || path.isAbsolute(name) || /^[a-zA-Z]:/.test(name)) {
    throw new Error(`Refusing to extract tar entry with unsafe path: ${name}`);
  }
  const target = path.resolve(root, name);
  if (target !== root && !target.startsWith(root + path.sep)) {
    throw new Error(`Refusing to extract tar entry outside of the target directory: ${name}`);
  }
  return target;
}
