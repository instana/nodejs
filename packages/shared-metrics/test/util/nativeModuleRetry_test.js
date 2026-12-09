/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const { expect } = require('chai');
const sinon = require('sinon');
const proxyquire = require('proxyquire').noPreserveCache();
const path = require('path');
const os = require('os');
const fs = require('fs');
const zlib = require('zlib');

const config = require('@_local/core/test/config');

describe('shared-metrics/util/nativeModuleRetry', function () {
  this.timeout(config.getTestTimeout());

  let logger;
  /** @type {typeof import('../../src/util/nativeModuleRetry')} */
  let nativeModuleRetry;
  let originalDescriptor;
  let archivePath;
  let extractedDir;

  const MODULE_NAME = `instana-non-existent-native-addon-for-test-${process.pid}`;

  const makeOpts = () => ({
    nativeModuleName: MODULE_NAME,
    nativeModulePath: path.join(os.tmpdir(), 'instana-test', MODULE_NAME),
    nativeModuleParentPath: path.join(os.tmpdir(), 'instana-test'),
    moduleRoot: path.join(__dirname, '..', '..'),
    message: `could not load ${MODULE_NAME}`
  });

  const loadWithArchive = archive => {
    const fakePath = Object.assign({}, path, {
      join: (...args) => {
        const result = path.join(...args);
        // Redirect any .tar.gz lookup to the archive created by the test.
        return result.endsWith('.tar.gz') ? archive : result;
      }
    });

    const cp = sinon.stub().resolves();

    nativeModuleRetry = proxyquire('../../src/util/nativeModuleRetry', {
      path: fakePath,
      '@instana/core': {
        uninstrumentedFs: Object.assign({}, fs, {
          stat: sinon.stub().callsFake((_p, cb) => cb(null, { isFile: () => true })),
          promises: { cp }
        })
      }
    });
    nativeModuleRetry.init({ logger });

    return { emitter: nativeModuleRetry.loadNativeAddOn(makeOpts()), cp };
  };

  beforeEach(async () => {
    logger = {
      debug: sinon.stub(),
      info: sinon.stub(),
      warn: sinon.stub()
    };
    originalDescriptor = Object.getOwnPropertyDescriptor(Buffer, 'concat');
    archivePath = path.join(os.tmpdir(), `dummy-${Date.now()}.tar.gz`);
    extractedDir = path.join(os.tmpdir(), MODULE_NAME);

    const { packTar } = await import('modern-tar');
    const tarBuffer = await packTar([
      { header: { name: `${MODULE_NAME}/`, type: 'directory' } },
      { header: { name: `${MODULE_NAME}/package.json`, size: 2 }, body: '{}' }
    ]);
    fs.writeFileSync(archivePath, zlib.gzipSync(tarBuffer));
  });

  afterEach(() => {
    sinon.restore();
    if (originalDescriptor) {
      Object.defineProperty(Buffer, 'concat', originalDescriptor);
    }
    fs.rmSync(archivePath, { force: true });
    fs.rmSync(extractedDir, { recursive: true, force: true });
  });

  it('should extract the precompiled archive and copy it', done => {
    const { emitter, cp } = loadWithArchive(archivePath);

    // The module does not really exist, so requiring it fails after the (successful) extraction.
    emitter.once('failed', () => {
      try {
        expect(cp.calledOnce).to.be.true;
        expect(fs.existsSync(path.join(extractedDir, 'package.json'))).to.be.true;
        expect(logger.warn.calledWithMatch(/Unpacking the precompiled build/)).to.be.false;
        done();
      } catch (err) {
        done(err);
      }
    });
    emitter.once('loaded', () => done(new Error('Expected "failed" event, got "loaded"')));
  });

  it('should extract the precompiled archive when Buffer.concat is read-only', done => {
    Object.defineProperty(Buffer, 'concat', {
      value: Buffer.concat,
      writable: false,
      configurable: true
    });

    const { emitter, cp } = loadWithArchive(archivePath);

    emitter.once('failed', () => {
      try {
        expect(cp.calledOnce).to.be.true;
        expect(fs.existsSync(path.join(extractedDir, 'package.json'))).to.be.true;
        expect(logger.warn.calledWithMatch(/Unpacking the precompiled build/)).to.be.false;
        done();
      } catch (err) {
        done(err);
      }
    });
    emitter.once('loaded', () => done(new Error('Expected "failed" event, got "loaded"')));
  });

  it('should emit "failed" and log a warning when the archive cannot be unpacked', done => {
    fs.writeFileSync(archivePath, 'this is not a gzip archive');

    const { emitter, cp } = loadWithArchive(archivePath);

    emitter.once('failed', () => {
      try {
        expect(cp.called).to.be.false;
        expect(logger.warn.calledWithMatch(/Unpacking the precompiled build/)).to.be.true;
        expect(logger.debug.calledWithMatch(/precompiled|failed/)).to.be.true;
        done();
      } catch (err) {
        done(err);
      }
    });
    emitter.once('loaded', () => done(new Error('Expected "failed" event, got "loaded"')));
  });
});
