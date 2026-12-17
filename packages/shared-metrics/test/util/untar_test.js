/*
 * (c) Copyright IBM Corp. 2026
 */

/* eslint-disable no-bitwise */

'use strict';

const { expect } = require('chai');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');

const { x } = require('../../src/util/untar');

const ADDONS_DIR = path.join(__dirname, '..', '..', 'addons');

/** @type {any} */
let referenceTar;
try {
  // eslint-disable-next-line import/no-extraneous-dependencies
  referenceTar = require('tar');
} catch (e) {
  // tar@8 is only installed on Node.js >= 22, the reference comparison is skipped otherwise.
}

function octal(value, length) {
  return `${value.toString(8).padStart(length - 1, '0')}\0`;
}

/**
 * Recalculates the checksum of a header (needed after a header has been modified by hand).
 */
function fixChecksum(buf) {
  buf.write('        ', 148);
  const sum = buf.reduce((acc, b) => acc + b, 0);
  buf.write(`${octal(sum, 7)} `, 148);
  return buf;
}

/**
 * Builds a single 512 byte tar header.
 */
function header({ name, size = 0, type = '0', linkname = '', prefix = '', mode = 0o644, magic = 'ustar\0' }) {
  const buf = Buffer.alloc(512);
  buf.write(name, 0, 100);
  buf.write(octal(mode, 8), 100);
  buf.write(octal(0, 8), 108);
  buf.write(octal(0, 8), 116);
  buf.write(octal(size, 12), 124);
  buf.write(octal(0, 12), 136);
  buf.write('        ', 148);
  buf.write(type, 156);
  buf.write(linkname, 157, 100);
  buf.write(`${magic}00`, 257);
  buf.write(prefix, 345, 155);
  return fixChecksum(buf);
}

function padded(content) {
  const body = Buffer.from(content);
  return Buffer.concat([body, Buffer.alloc((512 - (body.length % 512)) % 512)]);
}

function entry(opts, content = '') {
  const body = Buffer.from(content);
  return Buffer.concat([header(Object.assign({ size: body.length }, opts)), padded(body)]);
}

function paxRecord(key, value) {
  const rest = ` ${key}=${value}\n`;
  let len = Buffer.byteLength(rest) + 1;
  // the length field includes its own digits
  while (String(len).length + Buffer.byteLength(rest) !== len) len = String(len).length + Buffer.byteLength(rest);
  return `${len}${rest}`;
}

function buildTarGz(...entries) {
  return zlib.gzipSync(Buffer.concat([...entries, Buffer.alloc(1024)]));
}

describe('shared-metrics/util/untar', function () {
  let tmp;
  let dest;

  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'untar-test-'));
    dest = path.join(tmp, 'dest');
    fs.mkdirSync(dest);
  });

  afterEach(() => {
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  function extract(...entries) {
    const file = path.join(tmp, 'test.tar.gz');
    fs.writeFileSync(file, buildTarGz(...entries));
    return x({ cwd: dest, file });
  }

  const read = rel => fs.readFileSync(path.join(dest, rel), 'utf8');

  describe('synthetic archives', () => {
    it('extracts directories and files, including content spanning multiple blocks and file modes', async () => {
      const big = 'a'.repeat(1500);
      await extract(
        entry({ name: 'mod/', type: '5', mode: 0o755 }),
        entry({ name: 'mod/small.txt' }, 'hello'),
        entry({ name: 'mod/big.txt' }, big),
        entry({ name: 'mod/run.sh', mode: 0o755 }, '#!/bin/sh')
      );
      expect(read('mod/small.txt')).to.equal('hello');
      expect(read('mod/big.txt')).to.equal(big);
      expect(fs.statSync(path.join(dest, 'mod/run.sh')).mode & 0o111).to.not.equal(0);
    });

    it('supports GNU base-256 encoded sizes', async () => {
      const body = Buffer.from('base256');
      const hdr = header({ name: 'b256.txt', size: 0 });
      // base-256: high bit set, big-endian value in the remaining bytes of the 12 byte size field
      hdr.fill(0, 124, 136);
      hdr[124] = 0x80;
      hdr.writeUInt32BE(body.length, 132);
      fixChecksum(hdr);
      await extract(Buffer.concat([hdr, padded(body)]));
      expect(read('b256.txt')).to.equal('base256');
    });

    it('supports a valid PAX size record for the following entry', async () => {
      const body = Buffer.from('pax-size');
      // the size field of the header itself is 0, the real size is only given via PAX
      await extract(
        entry({ name: 'p', type: 'x' }, paxRecord('size', String(body.length))),
        Buffer.concat([header({ name: 'sized.txt', size: 0 }), padded(body)])
      );
      expect(read('sized.txt')).to.equal('pax-size');
    });

    it('supports a name with exactly 100 bytes (no NUL terminator)', async () => {
      const name = 'n'.repeat(100);
      await extract(entry({ name }, 'x'));
      expect(read(name)).to.equal('x');
    });

    it('supports old V7 headers without ustar magic', async () => {
      const hdr = header({ name: 'v7.txt', size: 2 });
      hdr.fill(0, 257, 265);
      fixChecksum(hdr);
      await extract(Buffer.concat([hdr, padded('v7')]));
      expect(read('v7.txt')).to.equal('v7');
    });

    it('treats a NUL type byte and empty numeric fields (old tar implementations) as a regular, empty file', async () => {
      const hdr = header({ name: 'old.txt' });
      hdr[156] = 0;
      hdr.fill(0, 100, 124); // mode, uid, gid
      hdr.fill(0, 124, 136); // size
      fixChecksum(hdr);
      await extract(hdr);
      expect(fs.lstatSync(path.join(dest, 'old.txt')).isFile()).to.be.true;
    });

    it('supports a directory entry for the extraction directory itself', async () => {
      await extract(entry({ name: './', type: '5' }), entry({ name: './a.txt' }, 'a'));
      expect(read('a.txt')).to.equal('a');
    });

    it('creates missing parent directories when there is no explicit directory entry', async () => {
      await extract(entry({ name: 'a/b/c.txt' }, 'x'));
      expect(read('a/b/c.txt')).to.equal('x');
    });

    it('supports the ustar prefix field', async () => {
      await extract(entry({ name: 'file.txt', prefix: 'some/long/prefix' }, 'x'));
      expect(read('some/long/prefix/file.txt')).to.equal('x');
    });

    it('ignores the prefix field for old GNU style headers', async () => {
      await extract(entry({ name: 'file.txt', prefix: 'garbage', magic: 'ustar  ' }, 'x'));
      expect(read('file.txt')).to.equal('x');
    });

    it('supports PAX extended headers (path)', async () => {
      const longName = `${'d'.repeat(120)}/file.txt`;
      await extract(
        entry({ name: 'PaxHeader', type: 'x' }, paxRecord('path', longName)),
        entry({ name: 'truncated' }, 'pax')
      );
      expect(read(longName)).to.equal('pax');
    });

    it('supports PAX records with multi-byte characters', async () => {
      await extract(entry({ name: 'PaxHeader', type: 'x' }, paxRecord('path', 'dä/ö.txt')), entry({ name: 'x' }, 'u'));
      expect(read('dä/ö.txt')).to.equal('u');
    });

    it('supports PAX headers for the following entry only', async () => {
      await extract(
        entry({ name: 'PaxHeader', type: 'x' }, paxRecord('path', 'first.txt')),
        entry({ name: 'ignored' }, '1'),
        entry({ name: 'second.txt' }, '2')
      );
      expect(read('first.txt')).to.equal('1');
      expect(read('second.txt')).to.equal('2');
    });

    it('ignores global PAX headers', async () => {
      await extract(entry({ name: 'g', type: 'g' }, paxRecord('comment', 'hi')), entry({ name: 'a.txt' }, 'a'));
      expect(read('a.txt')).to.equal('a');
    });

    it('supports GNU long names', async () => {
      const longName = `${'n'.repeat(150)}.txt`;
      await extract(entry({ name: '././@LongLink', type: 'L' }, `${longName}\0`), entry({ name: 'cut' }, 'gnu'));
      expect(read(longName)).to.equal('gnu');
    });

    it('materializes hard links as copies', async () => {
      await extract(
        entry({ name: 'a/orig.node' }, 'binary'),
        entry({ name: 'b/link.node', type: '1', linkname: 'a/orig.node' })
      );
      expect(read('b/link.node')).to.equal('binary');
    });

    it('supports PAX linkpath and GNU long link names for hard links', async () => {
      const longTarget = `${'t'.repeat(120)}.node`;
      await extract(
        entry({ name: '././@LongLink', type: 'L' }, `${longTarget}\0`),
        entry({ name: 'cut' }, 'binary'),
        entry({ name: '././@LongLink', type: 'K' }, `${longTarget}\0`),
        entry({ name: 'gnu-link.node', type: '1', linkname: 'cut' }),
        entry({ name: 'p', type: 'x' }, paxRecord('linkpath', longTarget)),
        entry({ name: 'pax-link.node', type: '1', linkname: 'cut' })
      );
      expect(read('gnu-link.node')).to.equal('binary');
      expect(read('pax-link.node')).to.equal('binary');
    });

    it('rejects a hard link to an entry that does not exist', async () => {
      let error;
      try {
        await extract(entry({ name: 'link', type: '1', linkname: 'missing.txt' }));
      } catch (e) {
        error = e;
      }
      expect(error).to.be.an('error');
      expect(error.code).to.equal('ENOENT');
    });

    it('rejects hard links pointing outside of the target directory', async () => {
      let error;
      try {
        await extract(entry({ name: 'link', type: '1', linkname: '../outside' }));
      } catch (e) {
        error = e;
      }
      expect(error).to.be.an('error');
    });

    it('ignores symbolic links', async () => {
      await extract(
        entry({ name: 'link', type: '2', linkname: '/usr/bin/python3' }),
        entry({ name: 'after.txt' }, 'still extracted')
      );
      expect(fs.existsSync(path.join(dest, 'link'))).to.be.false;
      expect(fs.lstatSync(path.join(dest, 'after.txt')).isFile()).to.be.true;
    });

    it('ignores macOS AppleDouble files', async () => {
      await extract(entry({ name: 'dir/._file.txt' }, 'meta'), entry({ name: 'dir/file.txt' }, 'data'));
      expect(fs.existsSync(path.join(dest, 'dir/._file.txt'))).to.be.false;
      expect(read('dir/file.txt')).to.equal('data');
    });

    it('handles an empty archive', async () => {
      await extract();
      expect(fs.readdirSync(dest)).to.deep.equal([]);
    });

    describe('security', () => {
      ['../evil.txt', 'a/../../evil.txt', '/etc/evil.txt', 'C:/evil.txt'].forEach(name => {
        it(`rejects entry with unsafe path ${name}`, async () => {
          let error;
          try {
            await extract(entry({ name }, 'evil'));
          } catch (e) {
            error = e;
          }
          expect(error).to.be.an('error');
          expect(error.message).to.match(/Refusing to extract/);
          expect(fs.existsSync(path.join(tmp, 'evil.txt'))).to.be.false;
        });
      });

      it('rejects unsafe paths provided via PAX headers', async () => {
        let error;
        try {
          await extract(entry({ name: 'p', type: 'x' }, paxRecord('path', '../evil.txt')), entry({ name: 'x' }, 'e'));
        } catch (e) {
          error = e;
        }
        expect(error).to.be.an('error');
        expect(fs.existsSync(path.join(tmp, 'evil.txt'))).to.be.false;
      });

      it('does not write through a symlink that was part of the archive', async () => {
        const outside = path.join(tmp, 'outside');
        fs.mkdirSync(outside);
        await extract(entry({ name: 'sym', type: '2', linkname: outside }), entry({ name: 'sym/evil.txt' }, 'evil'));
        expect(fs.existsSync(path.join(outside, 'evil.txt'))).to.be.false;
      });

      it('rejects a truncated archive', async () => {
        const full = Buffer.concat([entry({ name: 'a.txt' }, 'b'.repeat(2000))]);
        const file = path.join(tmp, 'trunc.tar.gz');
        fs.writeFileSync(file, zlib.gzipSync(full.subarray(0, 1024)));
        let error;
        try {
          await x({ cwd: dest, file });
        } catch (e) {
          error = e;
        }
        expect(error).to.be.an('error');
        expect(error.message).to.match(/truncated/);
      });

      it('rejects input that is not gzip', async () => {
        const file = path.join(tmp, 'plain.tar.gz');
        fs.writeFileSync(file, 'not a gzip file');
        let error;
        try {
          await x({ cwd: dest, file });
        } catch (e) {
          error = e;
        }
        expect(error).to.be.an('error');
      });

      it('rejects a decompression bomb', async () => {
        const file = path.join(tmp, 'bomb.tar.gz');
        fs.writeFileSync(file, zlib.gzipSync(Buffer.alloc(60 * 1024 * 1024)));
        let error;
        try {
          await x({ cwd: dest, file });
        } catch (e) {
          error = e;
        }
        expect(error).to.be.an('error');
        expect(fs.readdirSync(dest)).to.deep.equal([]);
      });

      it('does not apply a PAX size record to a following GNU long name header', async () => {
        const longName = `${'n'.repeat(150)}.txt`;
        await extract(
          entry({ name: 'p', type: 'x' }, paxRecord('size', '1')),
          entry({ name: '././@LongLink', type: 'L' }, `${longName}\0`),
          entry({ name: 'cut' }, 'x')
        );
        expect(fs.readdirSync(dest)).to.deep.equal([longName]);
        expect(read(longName)).to.equal('x');
      });

      it('rejects a NUL byte in a PAX path', async () => {
        let error;
        try {
          await extract(entry({ name: 'p', type: 'x' }, paxRecord('path', 'a\0b.txt')), entry({ name: 'x' }, 'e'));
        } catch (e) {
          error = e;
        }
        expect(error).to.be.an('error');
        expect(fs.readdirSync(dest)).to.deep.equal([]);
      });

      it('rejects a negative base-256 size', async () => {
        const hdr = header({ name: 'neg.txt' });
        hdr.fill(0, 124, 136);
        hdr[124] = 0xff;
        fixChecksum(hdr);
        let error;
        try {
          await extract(hdr);
        } catch (e) {
          error = e;
        }
        expect(error).to.be.an('error');
        expect(error.message).to.match(/Invalid or truncated/);
      });

      ['Infinity', 'NaN', '-1', 'abc'].forEach(value => {
        it(`rejects a PAX size of ${value}`, async () => {
          let error;
          try {
            await extract(entry({ name: 'p', type: 'x' }, paxRecord('size', value)), entry({ name: 'x' }, 'e'));
          } catch (e) {
            error = e;
          }
          expect(error).to.be.an('error');
        });
      });

      it('does not interpret newlines in PAX values as additional records', async () => {
        await extract(
          entry({ name: 'p', type: 'x' }, paxRecord('path', 'a.txt\n12 path=evil\n')),
          entry({ name: 'x' }, 'e')
        );
        expect(fs.readdirSync(dest)).to.deep.equal(['a.txt\n12 path=evil\n']);
      });

      it('rejects a header with an invalid checksum', async () => {
        const hdr = entry({ name: 'a.txt' }, 'a');
        hdr.write('0000000\0', 148);
        let error;
        try {
          await extract(hdr);
        } catch (e) {
          error = e;
        }
        expect(error).to.be.an('error');
        expect(error.message).to.match(/checksum/);
        expect(fs.readdirSync(dest)).to.deep.equal([]);
      });

      it('rejects a header whose content was modified after the checksum was calculated', async () => {
        const hdr = entry({ name: 'a.txt' }, 'a');
        hdr.write('b.txt', 0);
        let error;
        try {
          await extract(hdr);
        } catch (e) {
          error = e;
        }
        expect(error).to.be.an('error');
        expect(error.message).to.match(/checksum/);
      });

      it('rejects a PAX record with an invalid length', async () => {
        let error;
        try {
          await extract(entry({ name: 'p', type: 'x' }, '999 path=a.txt\n'), entry({ name: 'x' }, 'e'));
        } catch (e) {
          error = e;
        }
        expect(error).to.be.an('error');
      });

      it('rejects a missing archive file', async () => {
        let error;
        try {
          await x({ cwd: dest, file: path.join(tmp, 'does-not-exist.tar.gz') });
        } catch (e) {
          error = e;
        }
        expect(error).to.be.an('error');
        expect(error.code).to.equal('ENOENT');
      });
    });
  });

  describe('precompiled add-on archives shipped with this package', () => {
    function findArchives(dir) {
      if (!fs.existsSync(dir)) return [];
      return fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => {
        const p = path.join(dir, d.name);
        if (d.isDirectory()) return findArchives(p);
        return p.endsWith('.tar.gz') ? [p] : [];
      });
    }

    function listFiles(dir) {
      const result = {};
      (function walk(current) {
        fs.readdirSync(current, { withFileTypes: true }).forEach(d => {
          const p = path.join(current, d.name);
          if (d.isDirectory()) {
            walk(p);
          } else if (d.isFile() && !d.name.startsWith('._')) {
            result[path.relative(dir, p)] = fs.readFileSync(p).toString('base64');
          }
        });
      })(dir);
      return result;
    }

    const archives = findArchives(ADDONS_DIR);

    it('finds archives', () => {
      expect(archives).to.not.be.empty;
    });

    archives.forEach(archive => {
      const label = path.relative(ADDONS_DIR, archive);

      it(`extracts ${label} with a loadable native binary`, async () => {
        await x({ cwd: dest, file: archive });
        const files = Object.keys(listFiles(dest));
        expect(files.some(f => f.endsWith('.node') && f.includes(`${path.sep}Release${path.sep}`))).to.be.true;
        expect(files.some(f => f.endsWith('package.json'))).to.be.true;
      });

      (referenceTar ? it : it.skip)(`extracts ${label} identical to the tar package`, async () => {
        const refDest = path.join(tmp, 'ref');
        fs.mkdirSync(refDest);
        await referenceTar.x({ cwd: refDest, file: archive });
        await x({ cwd: dest, file: archive });
        expect(listFiles(dest)).to.deep.equal(listFiles(refDest));
      });
    });
  });
});
