/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

// NOTE: c8 bug https://github.com/bcoe/c8/issues/166
process.on('SIGTERM', () => {
  process.disconnect();
  process.exit(0);
});

const samplingRate = process.env.INSTANA_TEST_SAMPLING_RATE
  ? parseInt(process.env.INSTANA_TEST_SAMPLING_RATE, 10)
  : undefined;

require('@instana/collector')({
  tracing: {
    sampling: samplingRate !== undefined ? { rate: samplingRate } : undefined
  }
});

const http = require('http');
const port = require('@_local/collector/test/test_util/app-port')();

http
  .createServer((req, res) => {
    res.end('OK');
  })
  .listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`Sampling test app (${process.pid}): listening on port ${port}`);
  });
