/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const instanaBackendMapper = require('./tracing/backend_mappers');
const otlpTransformer = require('./otlpTransformer');

/**
 * @typedef {Object} ExportTarget
 * @property {string} [path]
 * @property {number} [port]
 * @property {string} [url]
 * @property {Record<string, string>} [headers]
 *
 * @typedef {Array<import('./core').InstanaBaseSpan>} InstanaSpans
 * @typedef {(error: Error | undefined, failedSpans: InstanaSpans) => void} ExportCallback
 *
 * @typedef {Object} Format
 * @property {(signal: 'traces' | 'logs' | 'metrics') => ExportTarget | undefined} getExportTarget
 * @property {(spans: InstanaSpans, cb: ExportCallback) => void} exportSpans
 *   Transforms and sends the spans. The callback is called exactly once. It receives the (internal format) spans that
 *   could not be sent and need to be retried. This is an empty array if everything was sent.
 * @property {(spans: InstanaSpans) => any} transformSpans
 *   Transforms the spans into the trace payload without sending it.
 * @property {(payload: Object<string, *>, cb: (...args: *) => *) => void} exportMetrics
 */

/** @type {import('./core').GenericLogger} */
let logger;
/** @type {import('.').DownstreamConnection} */
let connection;
/** @type {Format} */
let format;
/** @type {import('../../collector/src/pidStore')} */
let processIdentityProvider;

/** @type {Format} */
const instanaFormat = {
  getExportTarget(signal) {
    if (typeof processIdentityProvider?.pid !== 'number') {
      return undefined;
    }

    if (signal === 'traces') {
      return { path: `/com.instana.plugin.nodejs/traces.${processIdentityProvider.pid}` };
    }
    if (signal === 'metrics') {
      return { path: `/com.instana.plugin.nodejs.${processIdentityProvider.pid}` };
    }
    return undefined;
  },

  transformSpans(spans) {
    return (
      spans
        // Transform internal span data format into external (backend) readable format.
        .map(span => instanaBackendMapper.transform(span))
        .filter(span => {
          if (span.t != null) {
            return true;
          }

          logger.debug(`Span of type ${span.n} has no trace ID. Not transmitting this span.`);
          return false;
        })
    );
  },

  exportSpans(spans, cb) {
    const target = instanaFormat.getExportTarget('traces');
    connection.sendSpans({
      spans: instanaFormat.transformSpans(spans),
      ...(target ? { target } : {}),
      cb: error => {
        cb(error, error ? spans : []);
      }
    });
  },

  exportMetrics(payload, cb) {
    const target = instanaFormat.getExportTarget('metrics');
    connection.sendMetrics({
      data: payload,
      ...(target ? { target } : {}),
      cb
    });
  }
};

/** @type {Format} */
const otlpFormat = {
  getExportTarget(signal) {
    return otlpTransformer.getExportTarget(signal);
  },

  transformSpans(spans) {
    // Log spans are exported as a separate signal and are not part of the OTLP traces payload.
    const { traceSpans, logSpans } = otlpTransformer.splitSignals(spans);

    return {
      traces: otlpTransformer.traces.transform(traceSpans),
      logs: otlpTransformer.logs.transform(logSpans)
    };
  },

  exportSpans(spans, cb) {
    const { traceSpans, logSpans } = otlpTransformer.splitSignals(spans);

    /** @type {Array<{ spans: InstanaSpans, send: (done: (error?: Error) => void) => void }>} */
    const signals = [];

    if (traceSpans.length > 0) {
      signals.push({
        spans: traceSpans,
        send: done =>
          connection.sendSpans({
            spans: otlpTransformer.traces.transform(traceSpans),
            cb: done,
            target: otlpFormat.getExportTarget('traces')
          })
      });
    }

    if (logSpans.length > 0) {
      if (typeof connection.sendLogs === 'function') {
        signals.push({
          spans: logSpans,
          send: done =>
            connection.sendLogs({
              logs: otlpTransformer.logs.transform(logSpans),
              cb: done,
              target: otlpFormat.getExportTarget('logs')
            })
        });
      } else {
        logger.debug('Configured downstreamConnection has no function "sendLogs". Not transmitting log spans.');
      }
    }

    if (signals.length === 0) {
      return cb(undefined, []);
    }

    let pending = signals.length;
    /** @type {Error} */
    let firstError;
    /** @type {InstanaSpans} */
    let failedSpans = [];

    signals.forEach(signal => {
      signal.send(error => {
        if (error) {
          firstError = firstError || error;
          failedSpans = failedSpans.concat(signal.spans);
        }

        if (--pending === 0) {
          cb(firstError, failedSpans);
        }
      });
    });
  },

  exportMetrics(payload, cb) {
    connection.sendMetrics({
      data: otlpTransformer.metrics.transform(payload),
      target: otlpFormat.getExportTarget('metrics'),
      cb
    });
  }
};

/**
 * @param {import('./config').InstanaConfig} config
 */
function configure(config) {
  const otlpConfig = config.tracing?.otlp;

  if (otlpConfig?.enabled) {
    format = otlpFormat;
  } else {
    format = instanaFormat;
  }
}

/**
 * @param {import('./config').InstanaConfig} config
 * @param {import('.').DownstreamConnection} downstreamConnection
 * @param {import('../../collector/src/pidStore')} [_processIdentityProvider]
 */
exports.init = function init(config, downstreamConnection, _processIdentityProvider) {
  logger = config.logger;
  connection = null;
  processIdentityProvider = _processIdentityProvider;
  otlpTransformer.init(config);
  configure(config);

  if (!downstreamConnection) {
    logger.error('No downstreamConnection has been set.');
    return;
  }
  if (!downstreamConnection.sendSpans) {
    logger.error('Configured downstreamConnection has no attribute "sendSpans".');
    return;
  }
  if (typeof downstreamConnection.sendSpans !== 'function') {
    logger.error('downstreamConnection.sendSpans is not a function.');
    return;
  }
  if (!downstreamConnection.sendMetrics) {
    logger.error('Configured downstreamConnection has no attribute "sendMetrics".');
    return;
  }
  if (typeof downstreamConnection.sendMetrics !== 'function') {
    logger.error('downstreamConnection.sendMetrics is not a function.');
    return;
  }

  connection = downstreamConnection;
};

/**
 * The format can change after init, because the agent can send configuration.
 * @param {import('./config').InstanaConfig} config
 */
exports.activate = function activate(config) {
  otlpTransformer.activate(config);
  configure(config);
};

/**
 * @param {InstanaSpans} spans
 * @param {ExportCallback} cb
 */
exports.exportSpans = function exportSpans(spans, cb) {
  if (!connection) {
    return cb(new Error('No valid downstreamConnection available to export spans.'), spans);
  }

  format.exportSpans(spans, cb);
};

/**
 * @param {InstanaSpans} spans
 * @returns {any}
 */
exports.transformSpans = function transformSpans(spans) {
  return format.transformSpans(spans);
};

/**
 * @param {Object<string, *>} payload
 * @param {(...args: *) => *} cb
 */
exports.exportMetrics = function exportMetrics(payload, cb) {
  if (!connection) {
    return cb(new Error('No valid downstreamConnection available to export metrics.'));
  }

  format.exportMetrics(payload, cb);
};

/**
 * The spans of the bundle have been transformed via `transformSpans` already.
 * Instana: forward the Lambda bundle unchanged so the serverless connection can preserve its final-request behavior.
 * OTLP: there is no combined payload, so traces, logs and metrics are exported as separate signals.
 * @param {{ spans: any, metrics: Object<string, *> }} bundle
 * @param {boolean} finalLambdaRequest
 * @param {(error?: Error) => void} cb
 */
exports.exportBundle = function exportBundle(bundle, finalLambdaRequest, cb) {
  if (!connection) {
    return cb(new Error('No valid downstreamConnection available to export bundle.'));
  }

  if (format === otlpFormat) {
    const { traces, logs } = bundle.spans;
    // The Lambda metrics are wrapped as `{ plugins: [{ data }] }`, the OTLP transformer expects the plain metrics data.
    // The metrics are empty when only spans are sent (e.g. on a Lambda timeout).
    const metrics = bundle.metrics?.plugins?.[0]?.data;

    /** @type {Array<(done: (error?: Error) => void) => void>} */
    const sends = [];

    if (traces?.resourceSpans?.length > 0) {
      sends.push(done =>
        connection.sendSpans({ spans: traces, cb: done, target: otlpFormat.getExportTarget('traces') })
      );
    }

    if (logs?.resourceLogs?.length > 0) {
      if (typeof connection.sendLogs === 'function') {
        sends.push(done => connection.sendLogs({ logs, cb: done, target: otlpFormat.getExportTarget('logs') }));
      } else {
        logger.debug('Configured downstreamConnection has no function "sendLogs". Not transmitting log spans.');
      }
    }

    if (metrics) {
      sends.push(done =>
        connection.sendMetrics({
          data: otlpTransformer.metrics.transform(metrics),
          target: otlpFormat.getExportTarget('metrics'),
          cb: done
        })
      );
    }

    if (sends.length === 0) {
      return cb();
    }

    let pending = sends.length;
    /** @type {Error | undefined} */
    let firstError;
    sends.forEach(send =>
      send(error => {
        firstError = firstError || error;
        if (--pending === 0) {
          cb(firstError);
        }
      })
    );
    return;
  }

  if (typeof connection.sendBundle !== 'function') {
    return cb(new Error('Configured downstreamConnection has no function "sendBundle".'));
  }

  connection.sendBundle(bundle, finalLambdaRequest, cb);
};

/**
 * @param {any} event
 * @param {(error?: Error) => void} cb
 */
exports.sendEvent = function sendEvent(event, cb) {
  if (!connection) {
    return cb(new Error('No valid downstreamConnection available to send event.'));
  }

  if (typeof connection.sendEvent !== 'function') {
    return cb(new Error('Configured downstreamConnection has no function "sendEvent".'));
  }

  connection.sendEvent(event, cb);
};
