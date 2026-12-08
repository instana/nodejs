/*
 * (c) Copyright IBM Corp. 2021
 * (c) Copyright Instana Inc. and contributors 2020
 */

'use strict';

// NOTE: c8 bug https://github.com/bcoe/c8/issues/166
process.on('SIGTERM', () => {
  process.disconnect();
  process.exit(0);
});

require('@instana/collector')();

const async_ = require('async');
const bodyParser = require('body-parser');
const express = require('express');
const fs = require('fs');
const morgan = require('morgan');
const path = require('path');
const { Storage } = require('@google-cloud/storage');
const { v4: uuid } = require('uuid');
const logPrefix = `Google Cloud Storage Client (${process.pid}):\t`;

// INSTANA_CONNECT_GCS_EMULATOR_HOST points the Storage client at fake-gcs-server (e.g. http://127.0.0.1:4443).
const emulatorHost = process.env.INSTANA_CONNECT_GCS_EMULATOR_HOST;
if (!emulatorHost) {
  throw new Error('INSTANA_CONNECT_GCS_EMULATOR_HOST is required. Start fake-gcs-server and set this env var.');
}
const libraryMajorVersion = parseInt(process.env.LIBRARY_VERSION, 10);

let options;
if (libraryMajorVersion >= 9) {
  // Since @google-cloud/storage v9 a custom apiEndpoint no longer disables authentication. The emulator does not
  // need credentials, so use a pass-through auth client (no credential lookup, no Authorization header).
  // eslint-disable-next-line import/no-extraneous-dependencies
  const { GoogleAuth, PassThroughClient } = require('google-auth-library');
  options = {
    projectId: process.env.GCP_PROJECT || 'test-project',
    apiEndpoint: emulatorHost,
    retryOptions: { maxRetries: 5 },
    authClient: new GoogleAuth({ authClient: new PassThroughClient() })
  };
} else {
  options = {
    projectId: process.env.GCP_PROJECT || 'test-project',
    apiEndpoint: emulatorHost,
    retryOptions: { maxRetries: 5 }
  };
}

const storage = new Storage(options);

const port = require('@_local/collector/test/test_util/app-port')();
const bucketName = 'nodejs-tracer-test-bucket';
const fileName = 'test-file.txt';
const localFileName = path.join(__dirname, fileName);
// On real GCP this was a fixed service account. For the emulator any email works.
const serviceAccountEmail =
  process.env.GCS_SERVICE_ACCOUNT_EMAIL || 'test-service-account@test-project.iam.gserviceaccount.com';

const combineSource1 = randomObjectName('combine-source-1');
const combineSource2 = randomObjectName('combine-source-2');
const combineDestination = randomObjectName('combine-destination');

const app = express();

if (process.env.WITH_STDOUT) {
  app.use(morgan(`${logPrefix}:method :url :status`));
}

app.use(bodyParser.json());

// @google-cloud/storage v9 invokes callbacks twice when a request fails (once from the transport and once from a
// trailing `.catch(err => callback(err))`). Ignore the second response instead of crashing the app.
// TODO: Remove once fixed upstream: https://github.com/googleapis/google-cloud-node/issues/10060
if (libraryMajorVersion >= 9) {
  app.use((req, res, next) => {
    const originalSendStatus = res.sendStatus;
    res.sendStatus = function sendStatus() {
      if (res.headersSent) {
        return res;
      }
      return originalSendStatus.apply(res, arguments);
    };
    next();
  });
}

// The emulator starts empty — create the bucket before any tests hit the routes.
let ready = false;
async function ensureBucket() {
  try {
    const [exists] = await storage.bucket(bucketName).exists();
    if (!exists) {
      await storage.createBucket(bucketName);
      log(`Created bucket ${bucketName} in emulator`);
    } else {
      log(`Bucket ${bucketName} already exists in emulator`);
    }
    ready = true;
  } catch (e) {
    log(`Failed to create bucket ${bucketName}: ${e.message}`);
    process.exit(1);
  }
}
ensureBucket();

app.get('/', (req, res) => {
  if (ready) {
    res.sendStatus(200);
  } else {
    res.status(500).send('Not ready yet.');
  }
});

app.post('/storage-createBucket-bucket-delete-promise', async (req, res) => {
  try {
    const [bucket] = await storage.createBucket(randomBucketName());
    await bucket.delete();
    res.sendStatus(200);
  } catch (e) {
    log(e);
    res.sendStatus(500);
  }
});

app.post('/storage-createBucket-bucket-delete-callback', (req, res) => {
  storage.createBucket(randomBucketName(), (errCreate, bucket) => {
    if (errCreate) {
      log(errCreate);
      return res.sendStatus(500);
    }
    bucket.delete(errDelete => {
      if (errDelete) {
        log(errDelete);
        return res.sendStatus(500);
      }
      res.sendStatus(200);
    });
  });
});

app.post('/bucket-create-bucket-delete-promise', async (req, res) => {
  try {
    const bucket = storage.bucket(randomBucketName());
    await bucket.create();
    await bucket.delete();
    res.sendStatus(200);
  } catch (e) {
    log(e);
    res.sendStatus(500);
  }
});

app.post('/bucket-create-bucket-delete-callback', (req, res) => {
  storage.createBucket(randomBucketName(), (errCreate, bucket) => {
    if (errCreate) {
      log(errCreate);
      return res.sendStatus(500);
    }
    bucket.delete(errDelete => {
      if (errDelete) {
        log(errDelete);
        return res.sendStatus(500);
      }
      res.sendStatus(200);
    });
  });
});

app.post('/storage-get-buckets-promise', async (req, res) => {
  try {
    await storage.getBuckets();
    res.sendStatus(200);
  } catch (e) {
    log(e);
    res.sendStatus(500);
  }
});

app.post('/storage-get-buckets-callback', (req, res) => {
  storage.getBuckets(err => {
    if (err) {
      log(err);
      return res.sendStatus(500);
    }
    res.sendStatus(200);
  });
});

app.post('/storage-get-service-account-promise', async (req, res) => {
  try {
    await storage.getServiceAccount();
    res.sendStatus(200);
  } catch (e) {
    log(e);
    res.sendStatus(500);
  }
});

app.post('/storage-get-service-account-callback', (req, res) => {
  storage.getServiceAccount(err => {
    if (err) {
      log(err);
      return res.sendStatus(500);
    }
    res.sendStatus(200);
  });
});

// This could simply be an entry in the bucketRoutes array, but the retention period can cause conflicts with
// concurrently running tests that try to delete an object from the bucket so we make sure this route creates its own
// unique bucket beforehand.
app.post('/bucket-set-and-remove-retention-period-promise', async (req, res) => {
  try {
    const bn = randomBucketName();
    const bucket = storage.bucket(bn);
    await bucket.create();
    await bucket.setRetentionPeriod([1]);
    await bucket.removeRetentionPeriod();
    await bucket.delete();
    res.sendStatus(200);
  } catch (e) {
    log(e);
    res.sendStatus(500);
  }
});

// This could simply be an entry in the bucketRoutes array, but the retention period can cause conflicts with
// concurrently running tests that try to delete an object from the bucket so we make sure this route creates its own
// unique bucket beforehand.
app.post('/bucket-set-and-remove-retention-period-callback', (req, res) => {
  storage.createBucket(randomBucketName(), (errCreate, bucket) => {
    if (errCreate) {
      log(errCreate);
      return res.sendStatus(500);
    }
    bucket.setRetentionPeriod([1], errSet => {
      if (errSet) {
        log(errSet);
        return res.sendStatus(500);
      }
      bucket.removeRetentionPeriod(errRemove => {
        if (errRemove) {
          log(errRemove);
          return res.sendStatus(500);
        }
        bucket.delete(errDelete => {
          if (errDelete) {
            log(errDelete);
            return res.sendStatus(500);
          }
          res.sendStatus(200);
        });
      });
    });
  });
});

const bucketRoutes = [
  {
    pathPrefix: 'add-lifecycle-rule',
    actions: [
      {
        method: 'addLifecycleRule',
        args: [
          {
            action: { type: 'Delete' },
            condition: {
              age: 1
            }
          },
          {
            append: false
          }
        ]
      }
    ]
  },
  {
    pathPrefix: 'combine',
    actions: [
      {
        method: 'upload',
        args: [localFileName, { destination: combineSource1, gzip: true }]
      },
      {
        method: 'upload',
        args: [localFileName, { destination: combineSource2, gzip: true }]
      },
      {
        method: 'combine',
        args: [[combineSource1, combineSource2], combineDestination]
      }
    ]
  },
  {
    pathPrefix: 'delete-files',
    actions: [
      {
        method: 'upload',
        args: [localFileName, { destination: randomObjectName('delete-me'), gzip: true }]
      },
      {
        method: 'deleteFiles',
        args: [{ prefix: 'delete-me' }]
      }
    ]
  },
  {
    pathPrefix: 'delete-labels',
    actions: [
      {
        method: 'deleteLabels',
        args: ['non-existent-label']
      }
    ]
  },
  {
    pathPrefix: 'exists',
    actions: [
      {
        method: 'exists'
      }
    ]
  },
  {
    pathPrefix: 'get',
    actions: [
      {
        method: 'get'
      }
    ]
  },
  {
    pathPrefix: 'get-files',
    actions: [
      {
        method: 'getFiles'
      }
    ]
  },
  {
    pathPrefix: 'get-labels',
    actions: [
      {
        method: 'getLabels'
      }
    ]
  },
  {
    pathPrefix: 'get-metadata',
    actions: [
      {
        method: 'getMetadata'
      }
    ]
  },
  {
    pathPrefix: 'get-notifications',
    actions: [
      {
        method: 'getNotifications'
      }
    ]
  },
  {
    pathPrefix: 'set-cors-configuration',
    actions: [
      {
        method: 'setCorsConfiguration',
        args: [[{ maxAgeSeconds: 3600 }]]
      }
    ]
  },
  {
    pathPrefix: 'set-labels',
    actions: [
      {
        method: 'setLabels',
        args: [{ testlabel: 'test-value' }]
      }
    ]
  },
  {
    pathPrefix: 'set-metadata',
    actions: [
      {
        method: 'setMetadata',
        args: [{}]
      }
    ]
  },
  {
    pathPrefix: 'set-storage-class',
    actions: [
      {
        method: 'setStorageClass',
        args: ['standard']
      }
    ]
  },
  {
    pathPrefix: 'upload',
    actions: [
      {
        method: 'upload',
        args: [localFileName, { gzip: true }]
      }
    ]
  }
];

bucketRoutes.forEach(({ pathPrefix, actions }) => {
  app.post(`/bucket-${pathPrefix}-promise`, async (req, res) => {
    try {
      const bucket = storage.bucket(bucketName);
      for (let i = 0; i < actions.length; i++) {
        const { method, args } = actions[i];
        // eslint-disable-next-line no-await-in-loop
        await bucket[method].apply(bucket, args);
      }
      res.sendStatus(200);
    } catch (e) {
      log(e);
      res.sendStatus(500);
    }
  });

  app.post(`/bucket-${pathPrefix}-callback`, (req, res) => {
    const bucket = storage.bucket(bucketName);
    async_.series(
      actions.map(action => {
        const { method, args = [] } = action;
        return callOnce(bucket[method].bind(bucket, ...args));
      }),
      err => {
        if (err) {
          log(err);
          return res.sendStatus(500);
        }
        return res.sendStatus(200);
      }
    );
  });
});

app.post('/bucket-combine-error-promise', async (req, res) => {
  try {
    const bucket = storage.bucket(bucketName);
    await bucket.combine(['does-not-exist-1.txt', 'does-not-exist-2.txt'], 'combine-error.gz');
    log('Operation bucket.combine succeeded although it should not have succeeded.');
    res.sendStatus(500);
  } catch (e) {
    res.sendStatus(200);
  }
});

app.post('/bucket-combine-error-callback', (req, res) => {
  const bucket = storage.bucket(bucketName);
  bucket.combine(['does-not-exist-1.txt', 'does-not-exist-2.txt'], 'combine-error.gz', err => {
    if (err) {
      return res.sendStatus(200);
    }
    log('Operation bucket.combine succeeded although it should not have succeeded.');
    return res.sendStatus(500);
  });
});

const fileRoutes = [
  {
    pathPrefix: 'copy',
    uploadName: randomObjectName('source'),
    actions: [
      {
        method: 'copy',
        args: [randomObjectName('destination')]
      }
    ]
  },
  {
    pathPrefix: 'delete',
    uploadName: randomObjectName('file'),
    actions: [
      {
        method: 'delete'
      }
    ]
  },
  {
    pathPrefix: 'download',
    uploadName: randomObjectName('file'),
    actions: [
      {
        method: 'download'
      }
    ]
  },
  {
    pathPrefix: 'exists',
    uploadName: randomObjectName('file'),
    actions: [
      {
        method: 'exists'
      }
    ]
  },
  {
    pathPrefix: 'get',
    uploadName: randomObjectName('file'),
    actions: [
      {
        method: 'get'
      }
    ]
  },
  {
    pathPrefix: 'get-metadata',
    uploadName: randomObjectName('file'),
    actions: [
      {
        method: 'getMetadata'
      }
    ]
  },
  {
    pathPrefix: 'is-public',
    uploadName: randomObjectName('file'),
    actions: [
      {
        method: 'isPublic'
      }
    ]
  },
  {
    pathPrefix: 'move',
    uploadName: randomObjectName('file'),
    actions: [
      {
        method: 'move',
        args: [randomObjectName('destination')]
      }
    ]
  },
  {
    pathPrefix: 'save',
    uploadName: randomObjectName('file'),
    actions: [
      {
        method: 'save',
        args: ['some data']
      }
    ]
  },
  {
    pathPrefix: 'set-metadata',
    uploadName: randomObjectName('file'),
    actions: [
      {
        method: 'setMetadata',
        args: [{}]
      }
    ]
  },
  {
    pathPrefix: 'set-storage-class',
    uploadName: randomObjectName('file'),
    actions: [
      {
        method: 'setStorageClass',
        args: ['standard']
      }
    ]
  }
];

fileRoutes.forEach(({ pathPrefix, uploadName, actions }) => {
  app.post(`/file-${pathPrefix}-promise`, async (req, res) => {
    try {
      const bucket = storage.bucket(bucketName);
      // NOTE: when passing `resumable: false`, you need to pass the option to `file.save` too.
      //       there is currently no test for `resumeable: false`
      const [file] = await bucket.upload(localFileName, { destination: uploadName, gzip: true });

      for (let i = 0; i < actions.length; i++) {
        const { method, args } = actions[i];

        // eslint-disable-next-line no-await-in-loop
        await file[method].apply(file, args);
      }

      res.sendStatus(200);
    } catch (e) {
      log(e);
      res.sendStatus(500);
    }
  });

  app.post(`/file-${pathPrefix}-callback`, (req, res) => {
    const bucket = storage.bucket(bucketName);

    bucket.upload(localFileName, { destination: uploadName, gzip: true }, (errUpload, file) => {
      if (errUpload) {
        log(errUpload);
        return res.sendStatus(500);
      }

      async_.series(
        actions.map(action => {
          const { method, args = [] } = action;
          return callOnce(file[method].bind(file, ...args));
        }),
        err => {
          if (err) {
            log(err);
            return res.sendStatus(500);
          }
          return res.sendStatus(200);
        }
      );
    });
  });
});

app.post('/file-read-stream', async (req, res) => {
  try {
    const bucket = storage.bucket(bucketName);
    const [remoteSource] = await bucket.upload(localFileName, { destination: randomObjectName('file'), gzip: true });
    const localTarget = path.join(__dirname, 'read-stream-target.txt');

    remoteSource
      .createReadStream()
      .on('error', err => {
        log(err);
        res.sendStatus(500);
      })
      .on('end', () => res.sendStatus(200))
      .pipe(fs.createWriteStream(localTarget));
  } catch (err) {
    log(err);
    res.sendStatus(500);
  }
});

app.post('/file-write-stream', async (req, res) => {
  const bucket = storage.bucket(bucketName);
  const file = bucket.file(randomObjectName('target'));
  fs.createReadStream(localFileName)
    .pipe(file.createWriteStream({ resumable: false }))
    .on('error', err => {
      log(err);
      res.sendStatus(500);
    })
    .on('finish', () => {
      res.sendStatus(200);
    });
});

app.post('/hmac-keys-promise', async (req, res) => {
  try {
    const [hmacKey] = await storage.createHmacKey(serviceAccountEmail);
    await hmacKey.setMetadata({
      state: 'INACTIVE'
    });
    await hmacKey.getMetadata();
    await hmacKey.get('ACCESS_KEY');
    await hmacKey.delete();
    res.sendStatus(200);
  } catch (e) {
    log(e);
    res.sendStatus(500);
  }
});

app.post('/hmac-keys-callback', (req, res) => {
  storage.createHmacKey(serviceAccountEmail, (errCreate, hmacKey) => {
    if (errCreate) {
      log(errCreate);
      return res.sendStatus(500);
    }
    hmacKey.setMetadata(
      {
        state: 'INACTIVE'
      },
      errSetMd => {
        if (errSetMd) {
          log(errSetMd);
          return res.sendStatus(500);
        }
        hmacKey.getMetadata(errGetMd => {
          if (errGetMd) {
            log(errGetMd);
            return res.sendStatus(500);
          }
          hmacKey.get('ACCESS_KEY', errGet => {
            if (errGet) {
              log(errGet);
              return res.sendStatus(500);
            }
            hmacKey.delete(errDelete => {
              if (errDelete) {
                log(errDelete);
                return res.sendStatus(500);
              }
              res.sendStatus(200);
            });
          });
        });
      }
    );
  });
});

app.listen(port, () => {
  log(`Listening on port: ${port}`);
});

// @google-cloud/storage v9 invokes the callback twice when a request fails. async.series throws on the second call.
// TODO: Remove once fixed upstream: https://github.com/googleapis/google-cloud-node/issues/10060
function callOnce(task) {
  if (libraryMajorVersion < 9) {
    return task;
  }
  return callback => {
    let called = false;
    task((...args) => {
      if (called) {
        return;
      }
      called = true;
      callback(...args);
    });
  };
}

function randomBucketName() {
  return `${bucketName}-${uuid()}`;
}

function randomObjectName(prefix) {
  return `${prefix}-${uuid()}`;
}

function log() {
  /* eslint-disable no-console */
  const args = Array.prototype.slice.call(arguments);
  args.unshift(logPrefix);
  console.log.apply(console, args);
}
