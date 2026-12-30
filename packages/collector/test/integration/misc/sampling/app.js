/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

// NOTE: c8 bug https://github.com/bcoe/c8/issues/166
process.on('SIGTERM', () => {
  process.disconnect();
  process.exit(0);
});

// Either a rate (INSTANA_TEST_SAMPLING_RATE) or a threshold with a precision (INSTANA_TEST_SAMPLING_THRESHOLD and
// INSTANA_TEST_SAMPLING_PRECISION, that is how the Trace Volume Manager configures sampling) is configured in code.
const sampling = {};
if (process.env.INSTANA_TEST_SAMPLING_RATE) {
  sampling.rate = parseInt(process.env.INSTANA_TEST_SAMPLING_RATE, 10);
}
if (process.env.INSTANA_TEST_SAMPLING_THRESHOLD) {
  sampling.threshold = process.env.INSTANA_TEST_SAMPLING_THRESHOLD;
}
if (process.env.INSTANA_TEST_SAMPLING_PRECISION) {
  sampling.precision = parseInt(process.env.INSTANA_TEST_SAMPLING_PRECISION, 10);
}

require('@instana/collector')({
  tracing: {
    sampling: Object.keys(sampling).length > 0 ? sampling : undefined
  }
});

const fs = require('fs');
const path = require('path');
const http = require('http');
const port = require('@_local/collector/test/test_util/app-port')();

const downstreamServer = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.end(
    JSON.stringify({
      'x-instana-l': req.headers['x-instana-l'],
      'x-instana-t': req.headers['x-instana-t'],
      'x-instana-s': req.headers['x-instana-s'],
      traceparent: req.headers.traceparent,
      tracestate: req.headers.tracestate
    })
  );
});

downstreamServer.listen(() => {
  const downstreamPort = downstreamServer.address().port;

  // With APP_USES_HTTP2=true, the app is served via the HTTP/2 compat API (TLS), the downstream call stays HTTP/1.
  const sslDir = path.join(path.dirname(require.resolve('@_local/collector/package.json')), 'test', 'apps', 'ssl');
  const createServer =
    process.env.APP_USES_HTTP2 === 'true'
      ? handler =>
          require('http2').createSecureServer(
            { key: fs.readFileSync(path.join(sslDir, 'key')), cert: fs.readFileSync(path.join(sslDir, 'cert')) },
            handler
          )
      : handler => http.createServer(handler);

  createServer((req, res) => {
    if (req.url === '/downstream') {
      // Makes an outgoing call and responds with the tracing headers that arrived downstream, that is, what this
      // service propagates.
      http
        .get({ port: downstreamPort, path: '/', agent: false }, downstreamResponse => {
          let body = '';
          downstreamResponse.on('data', chunk => {
            body += chunk;
          });
          downstreamResponse.on('end', () => {
            res.setHeader('Content-Type', 'application/json');
            res.end(body);
          });
        })
        .on('error', () => res.end('error'));
    } else {
      res.end('OK');
    }
  }).listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`Sampling test app (${process.pid}): listening on port ${port}`);
  });
});
