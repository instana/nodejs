/*
 * (c) Copyright IBM Corp. 2022
 */

'use strict';

const chai = require('chai');
const { expect } = chai;
const proxyquire = require('proxyquire');
const EventEmitter = require('events');
const sinon = require('sinon');
const sinonChai = require('sinon-chai');
const testUtils = require('@_local/core/test/test_util');

chai.use(sinonChai);

class MockRequestEmitter extends EventEmitter {
  setTimeout() {}

  write(payload) {
    this.payload = payload;
  }

  end() {}
}

class MockResponseEmitter extends EventEmitter {
  setEncoding() {}

  resume() {}
}

describe('agent connection/bazel', function () {
  let agentConnection;
  let lastRequest;

  describe("Bazel's node-patches are present", () => {
    before(() => {
      agentConnection = proxyquire('@_local/collector/src/agentConnection', {
        // stub out the http communication part of the announce request
        '@instana/core': mockInstanaCoreHttp()
      });

      agentConnection.init(
        { logger: testUtils.createFakeLogger(), tracing: { otlp: { enabled: false } } },
        { pid: 1234 }
      );
    });

    it('should remove the leading path segmentes which node-patches prepends', done => {
      agentConnection.announceNodeCollector(() => {
        const announcePayload = JSON.parse(lastRequest.payload.toString());
        expect(announcePayload.fd).to.equal('13');
        expect(announcePayload.inode).to.equal('socket:[12345]');
        done();
      });
    });
  });

  describe("Bazel's node-patches are not present", () => {
    before(() => {
      agentConnection = proxyquire('@_local/collector/src/agentConnection', {
        // Stub out the fs part part of the fd/inode lookup (the readlinkSync call), and act as if node-patches from
        // Bazel were not active, that is, act like an unpatched fs modules would work on Linux and return an
        // unqualified file name (no absolute path) from readlinkSync.
        fs: mockFs('socket:[12345]'),

        // stub out the http communication part of the announce request
        '@instana/core': mockInstanaCoreHttp()
      });

      agentConnection.init(
        { logger: testUtils.createFakeLogger(), tracing: { otlp: { enabled: false } } },
        { pid: 1234 }
      );
    });

    it('should not modify the readlinkSync result', done => {
      agentConnection.announceNodeCollector(() => {
        const announcePayload = JSON.parse(lastRequest.payload.toString());
        expect(announcePayload.fd).to.equal('13');
        expect(announcePayload.inode).to.equal('socket:[12345]');
        done();
      });
    });
  });

  function mockFs(readlinkSyncResult) {
    return {
      readlinkSync: () => readlinkSyncResult
    };
  }

  function mockInstanaCoreHttp() {
    return {
      uninstrumentedHttp: {
        http: {
          request: function (options, responseCallback) {
            const req = new MockRequestEmitter();
            lastRequest = req;

            setImmediate(() => {
              req.emit('socket', {
                _handle: {
                  fd: '13'
                }
              });

              setImmediate(() => {
                const res = new MockResponseEmitter();
                res.statusCode = 200;
                responseCallback(res);

                setImmediate(() => {
                  res.emit('end');
                });
              });
            });
            return req;
          }
        }
      },
      // Stub out the fs part part of the fd/inode lookup (the readlinkSync call), and act as if node-patches from
      // Bazel were active, that is, return an absolute path from readlinkSync.
      uninstrumentedFs: mockFs(`/proc/${process.pid}/fd/socket:[12345]`)
    };
  }
});

describe('agent connection/export endpoints', function () {
  let agentConnection;
  let httpRequestStub;
  let logger;
  let requestTimeout;
  let pidStore;
  let agentOptsStub;
  let requests;
  let responseQueue;

  class ExportRequestEmitter extends EventEmitter {
    constructor() {
      super();
      this.destroyed = false;
    }

    setTimeout(timeout, handler) {
      this.timeout = timeout;
      this.timeoutHandler = handler;
    }

    write(payload) {
      this.payload = payload;
    }

    end() {
      if (this.destroyed) return;
      if (this.autoError) {
        setImmediate(() => {
          if (!this.destroyed) this.emit('error', this.autoError);
        });
        return;
      }

      const nextResponse = responseQueue.shift() || { statusCode: 200, body: '' };
      setImmediate(() => {
        if (this.destroyed) return;
        const res = new MockResponseEmitter();
        res.statusCode = nextResponse.statusCode;
        this.response = res;
        this.responseCallback(res);

        setImmediate(() => {
          if (this.destroyed) return;
          if (nextResponse.body) {
            res.emit('data', nextResponse.body);
          }
          res.emit('end');
        });
      });
    }

    destroy() {
      this.destroyed = true;
    }
  }

  beforeEach(() => {
    requests = [];
    responseQueue = [];
    logger = testUtils.createFakeLogger();
    sinon.spy(logger, 'error');
    sinon.spy(logger, 'warn');
    sinon.spy(logger, 'info');
    sinon.spy(logger, 'debug');
    sinon.spy(logger, 'trace');

    requestTimeout = 5000;
    pidStore = { pid: 4711 };
    agentOptsStub = {
      host: '127.0.0.1',
      port: 42699,
      requestTimeout
    };

    httpRequestStub = sinon.stub().callsFake((options, responseCallback) => {
      const req = new ExportRequestEmitter();
      req.options = options;
      req.responseCallback = responseCallback;
      requests.push(req);
      if (options.path === '/com.instana.plugin.nodejs.discovery') {
        setImmediate(() => req.emit('socket', {}));
      }
      return req;
    });
  });

  afterEach(() => {
    sinon.restore();
  });

  function initAgentConnection(customConfig = {}) {
    const config = {
      logger,
      tracing: {
        otlp: {
          enabled: false,
          port: 4318
        }
      },
      ...customConfig
    };

    if (!config.tracing) {
      config.tracing = {
        otlp: {
          enabled: false,
          port: 4318
        }
      };
    }
    if (!config.tracing.otlp) {
      config.tracing.otlp = {
        enabled: false,
        port: 4318
      };
    }

    agentConnection = proxyquire('@_local/collector/src/agentConnection', {
      '@instana/core': {
        util: {
          atMostOnce: (_name, fn) => fn,
          propertySizes: () => []
        },
        uninstrumentedHttp: {
          http: {
            request: httpRequestStub,
            agent: {}
          }
        },
        uninstrumentedFs: {
          readFileSync: () => null
        }
      },
      './agent/opts': agentOptsStub,
      './cmdline': {
        init: sinon.stub(),
        getCmdline: sinon.stub().returns({})
      }
    });

    agentConnection.init(config, pidStore);
    return agentConnection;
  }

  const otlpTarget = signal => ({ path: `/v1/${signal}`, port: 4318 });

  function failNextRequestWith(requestError) {
    httpRequestStub.callsFake((options, responseCallback) => {
      const req = new ExportRequestEmitter();
      req.options = options;
      req.responseCallback = responseCallback;
      req.autoError = requestError;
      requests.push(req);
      if (options.path === '/com.instana.plugin.nodejs.discovery') {
        setImmediate(() => req.emit('socket', {}));
      }
      return req;
    });
  }

  describe('sendSpans', () => {
    it('should report an error without an export target path', done => {
      initAgentConnection();

      agentConnection.sendSpans({
        spans: [{ n: 'span', k: 1 }],
        target: undefined,
        cb: err => {
          expect(err).to.exist;
          expect(err.message).to.equal('Cannot send spans without an export target path.');
          expect(requests).to.have.lengthOf(0);
          done();
        }
      });
    });

    it('should use the Instana traces endpoint by default', done => {
      initAgentConnection();
      responseQueue.push({ statusCode: 200, body: '' });

      agentConnection.sendSpans({
        spans: [{ n: 'span', k: 1 }],
        target: { path: '/com.instana.plugin.nodejs/traces.4711' },
        cb: err => {
          expect(err).to.not.exist;
          expect(requests).to.have.lengthOf(1);
          expect(requests[0].options).to.include({
            host: '127.0.0.1',
            port: 42699,
            path: '/com.instana.plugin.nodejs/traces.4711',
            method: 'POST'
          });
          expect(requests[0].options.headers['Content-Type']).to.equal('application/json; charset=UTF-8');
          expect(JSON.parse(requests[0].payload.toString())).to.deep.equal([{ n: 'span', k: 1 }]);
          done();
        }
      });
    });

    it('should not change the endpoint when the config enables OTLP, only the caller decides', done => {
      initAgentConnection({ tracing: { otlp: { enabled: true, port: 4318 } } });
      responseQueue.push({ statusCode: 200, body: '' });

      agentConnection.sendSpans({
        spans: [{ n: 'span', k: 1 }],
        target: { path: '/com.instana.plugin.nodejs/traces.4711' },
        cb: err => {
          expect(err).to.not.exist;
          expect(requests[0].options.port).to.equal(42699);
          expect(requests[0].options.path).to.equal('/com.instana.plugin.nodejs/traces.4711');
          done();
        }
      });
    });

    it('should ignore url and headers of the export target and always send to the agent', done => {
      initAgentConnection();
      responseQueue.push({ statusCode: 200, body: '' });

      agentConnection.sendSpans({
        spans: [{ n: 'span', k: 1 }],
        target: {
          path: '/v1/traces',
          port: 4318,
          url: 'http://otel-collector:4318/v1/traces',
          headers: { 'x-instana-key': 'secret-key' }
        },
        cb: err => {
          expect(err).to.not.exist;
          expect(requests).to.have.lengthOf(1);
          expect(requests[0].options).to.include({ host: '127.0.0.1', port: 4318, path: '/v1/traces' });
          expect(requests[0].options.headers['x-instana-key']).to.not.exist;
          done();
        }
      });
    });

    it('should use path and port of the export target', done => {
      initAgentConnection();
      responseQueue.push({ statusCode: 200, body: '' });

      agentConnection.sendSpans({
        spans: [{ n: 'span', k: 1 }],
        target: otlpTarget('traces'),
        cb: err => {
          expect(err).to.not.exist;
          expect(requests).to.have.lengthOf(1);
          expect(requests[0].options).to.include({
            host: '127.0.0.1',
            port: 4318,
            path: '/v1/traces',
            method: 'POST'
          });
          expect(requests[0].options.headers['Content-Type']).to.equal('application/json; charset=UTF-8');
          expect(JSON.parse(requests[0].payload.toString())).to.deep.equal([{ n: 'span', k: 1 }]);
          done();
        }
      });
    });

    it('should report request failures with the target path in the error message', done => {
      initAgentConnection();
      failNextRequestWith(new Error('connection refused'));

      agentConnection.sendSpans({
        spans: [{ n: 'span', k: 1 }],
        target: otlpTarget('traces'),
        cb: err => {
          expect(err).to.exist;
          expect(err.message).to.equal('Send data to agent via POST /v1/traces. Request failed: connection refused');
          done();
        }
      });
    });

    it('should ignore 404 responses for traces on a custom target', done => {
      initAgentConnection();
      responseQueue.push({ statusCode: 404, body: '' });

      agentConnection.sendSpans({
        spans: [{ n: 'span', k: 1 }],
        target: otlpTarget('traces'),
        cb: err => {
          expect(err).to.not.exist;
          done();
        }
      });
    });
  });

  describe('sendLogs', () => {
    const otlpLogs = { resourceLogs: [] };

    it('should not send logs without an export target, because the agent has no native logs endpoint', done => {
      initAgentConnection();

      agentConnection.sendLogs({
        logs: otlpLogs,
        target: null,
        cb: err => {
          expect(err).to.exist;
          expect(err.message).to.equal('Cannot send logs without an export target path.');
          expect(requests).to.have.lengthOf(0);
          done();
        }
      });
    });

    it('should use the agent port if the export target has no port', done => {
      initAgentConnection();
      responseQueue.push({ statusCode: 200, body: '' });

      agentConnection.sendLogs({
        logs: otlpLogs,
        target: { path: '/v1/logs' },
        cb: err => {
          expect(err).to.not.exist;
          expect(requests[0].options).to.include({ port: 42699, path: '/v1/logs' });
          done();
        }
      });
    });

    it('should use path and port of the export target', done => {
      initAgentConnection();
      responseQueue.push({ statusCode: 200, body: '' });

      agentConnection.sendLogs({
        logs: otlpLogs,
        target: otlpTarget('logs'),
        cb: err => {
          expect(err).to.not.exist;
          expect(requests).to.have.lengthOf(1);
          expect(requests[0].options).to.include({
            host: '127.0.0.1',
            port: 4318,
            path: '/v1/logs',
            method: 'POST'
          });
          expect(requests[0].options.headers['Content-Type']).to.equal('application/json; charset=UTF-8');
          expect(JSON.parse(requests[0].payload.toString())).to.deep.equal(otlpLogs);
          done();
        }
      });
    });

    it('should report request failures with the target path in the error message', done => {
      initAgentConnection();
      failNextRequestWith(new Error('connection refused'));

      agentConnection.sendLogs({
        logs: otlpLogs,
        target: otlpTarget('logs'),
        cb: err => {
          expect(err).to.exist;
          expect(err.message).to.equal('Send data to agent via POST /v1/logs. Request failed: connection refused');
          done();
        }
      });
    });

    it('should ignore 404 responses for logs', done => {
      initAgentConnection();
      responseQueue.push({ statusCode: 404, body: '' });

      agentConnection.sendLogs({
        logs: otlpLogs,
        target: otlpTarget('logs'),
        cb: err => {
          expect(err).to.not.exist;
          done();
        }
      });
    });
  });

  describe('sendMetrics', () => {
    it('should report an error without an export target path', done => {
      initAgentConnection();

      agentConnection.sendMetrics({
        data: {},
        target: undefined,
        cb: err => {
          expect(err).to.exist;
          expect(err.message).to.equal('Cannot send metrics without an export target path.');
          expect(requests).to.have.lengthOf(0);
          done();
        }
      });
    });

    it('should use the path supplied by the dispatcher', done => {
      initAgentConnection();
      responseQueue.push({ statusCode: 200, body: '["ok"]' });

      agentConnection.sendMetrics({
        data: { m: 1 },
        target: { path: '/com.instana.plugin.nodejs.4711' },
        cb: (err, body) => {
          expect(err).to.not.exist;
          expect(body).to.deep.equal(['ok']);
          expect(requests).to.have.lengthOf(1);
          expect(requests[0].options).to.include({
            host: '127.0.0.1',
            port: 42699,
            path: '/com.instana.plugin.nodejs.4711',
            method: 'POST'
          });
          expect(JSON.parse(requests[0].payload.toString())).to.deep.equal({ m: 1 });
          done();
        }
      });
    });

    it('should use path and port of the export target', done => {
      initAgentConnection();
      responseQueue.push({ statusCode: 200, body: '[]' });

      agentConnection.sendMetrics({
        data: { resourceMetrics: [] },
        target: otlpTarget('metrics'),
        cb: (err, body) => {
          expect(err).to.not.exist;
          expect(body).to.deep.equal([]);
          expect(requests).to.have.lengthOf(1);
          expect(requests[0].options).to.include({
            host: '127.0.0.1',
            port: 4318,
            path: '/v1/metrics',
            method: 'POST'
          });
          expect(requests[0].options.headers['Content-Type']).to.equal('application/json; charset=UTF-8');
          expect(JSON.parse(requests[0].payload.toString())).to.deep.equal({ resourceMetrics: [] });
          done();
        }
      });
    });

    it('should forward request errors to the callback', done => {
      initAgentConnection();
      failNextRequestWith(new Error('socket hang up'));

      agentConnection.sendMetrics({
        data: { resourceMetrics: [] },
        target: otlpTarget('metrics'),
        cb: (err, body) => {
          expect(err).to.exist;
          expect(body).to.equal(null);
          expect(err.message).to.equal('Send data to agent via POST /v1/metrics. Request failed: socket hang up');
          expect(logger.error).to.not.have.been.called;
          done();
        }
      });
    });

    it('should not log default metrics errors', done => {
      initAgentConnection();
      failNextRequestWith(new Error('socket hang up'));

      agentConnection.sendMetrics({
        data: { m: 1 },
        target: { path: '/com.instana.plugin.nodejs.4711' },
        cb: err => {
          expect(err).to.exist;
          expect(err.message).to.equal(
            'Send data to agent via POST /com.instana.plugin.nodejs.4711. Request failed: socket hang up'
          );
          expect(logger.error).to.not.have.been.called;
          done();
        }
      });
    });

    it('should forward non-2xx responses as errors', done => {
      initAgentConnection();
      responseQueue.push({ statusCode: 500, body: 'boom' });

      agentConnection.sendMetrics({
        data: { resourceMetrics: [] },
        target: otlpTarget('metrics'),
        cb: (err, body) => {
          expect(err).to.exist;
          expect(body).to.equal(null);
          expect(err.message).to.equal('Failed to send data to agent via POST /v1/metrics. Got status code 500.');
          expect(logger.error).to.not.have.been.called;
          done();
        }
      });
    });

    it('should use the port of the export target', done => {
      initAgentConnection();
      responseQueue.push({ statusCode: 200, body: '' });

      agentConnection.sendMetrics({
        data: { resourceMetrics: [] },
        target: { path: '/v1/metrics', port: 9999 },
        cb: err => {
          expect(err).to.not.exist;
          expect(requests[0].options.port).to.equal(9999);
          expect(requests[0].options.path).to.equal('/v1/metrics');
          done();
        }
      });
    });
  });

  describe('announceNodeCollector', () => {
    it('should announce successfully', done => {
      initAgentConnection();
      responseQueue.push({ statusCode: 200, body: '{"pid":4711}' });

      agentConnection.announceNodeCollector((err, body) => {
        expect(err).to.not.exist;
        expect(body).to.equal('{"pid":4711}');
        expect(requests[0].options.method).to.equal('PUT');
        expect(requests[0].options.path).to.equal('/com.instana.plugin.nodejs.discovery');
        done();
      });
    });

    it('should handle socket event with fd and inode', done => {
      agentConnection = proxyquire('@_local/collector/src/agentConnection', {
        '@instana/core': {
          util: {
            atMostOnce: (_name, fn) => fn,
            propertySizes: () => []
          },
          uninstrumentedHttp: {
            http: {
              request: httpRequestStub,
              agent: {}
            }
          },
          uninstrumentedFs: {
            readFileSync: () => '0-3',
            readlinkSync: () => '/proc/4711/fd/12345'
          }
        },
        './agent/opts': agentOptsStub,
        './cmdline': {
          init: sinon.stub(),
          getCmdline: sinon.stub().returns({ name: 'node', args: ['app.js'] })
        }
      });
      agentConnection.init({ logger, tracing: { otlp: { enabled: false } } }, pidStore);

      responseQueue.push({ statusCode: 200, body: '{"pid":4711}' });

      agentConnection.announceNodeCollector((err, body) => {
        expect(err).to.not.exist;
        expect(body).to.equal('{"pid":4711}');
        done();
      });

      // Emit socket event on the request
      const fakeSocket = { _handle: { fd: 3 } };
      requests[0].emit('socket', fakeSocket);
    });

    it('should handle announce status code error', done => {
      initAgentConnection();
      responseQueue.push({ statusCode: 500, body: 'Internal Error' });

      agentConnection.announceNodeCollector(err => {
        expect(err).to.exist;
        expect(err.message).to.include('Announce to agent failed with status code 500');
        done();
      });
    });

    it('should handle announce timeout', done => {
      initAgentConnection();

      agentConnection.announceNodeCollector(err => {
        expect(err).to.exist;
        expect(err.message).to.include('Announce request to agent failed due to timeout');
        done();
      });

      requests[0].timeoutHandler();
    });

    it('should handle announce error', done => {
      initAgentConnection();
      failNextRequestWith(new Error('connection reset'));

      agentConnection.announceNodeCollector(err => {
        expect(err).to.exist;
        expect(err.message).to.include('Announce request to agent failed due to: connection reset');
        done();
      });
    });
  });

  describe('checkWhetherAgentIsReadyToAcceptData', () => {
    it('should return true when status is 200', done => {
      initAgentConnection();
      responseQueue.push({ statusCode: 200, body: '' });

      agentConnection.checkWhetherAgentIsReadyToAcceptData(ready => {
        expect(ready).to.be.true;
        expect(agentConnection.isConnected()).to.be.true;
        done();
      });
    });

    it('should return false when status is 500', done => {
      initAgentConnection();
      responseQueue.push({ statusCode: 500, body: '' });

      agentConnection.checkWhetherAgentIsReadyToAcceptData(ready => {
        expect(ready).to.be.false;
        expect(agentConnection.isConnected()).to.be.false;
        done();
      });
    });

    it('should handle timeout when checking readiness', done => {
      initAgentConnection();

      agentConnection.checkWhetherAgentIsReadyToAcceptData(ready => {
        expect(ready).to.be.false;
        expect(agentConnection.isConnected()).to.be.false;
        done();
      });

      requests[0].timeoutHandler();
    });

    it('should handle error when checking readiness', done => {
      initAgentConnection();
      failNextRequestWith(new Error('ECONNREFUSED'));

      agentConnection.checkWhetherAgentIsReadyToAcceptData(ready => {
        expect(ready).to.be.false;
        expect(agentConnection.isConnected()).to.be.false;
        done();
      });
    });
  });

  describe('sendLogToAgent', () => {
    it('should send log with stack trace', () => {
      initAgentConnection();
      agentConnection.sendLogToAgent('warn', 'something happened', 'Error: stack\n at foo');
      expect(requests).to.have.lengthOf(1);
      expect(requests[0].options.path).to.equal('/com.instana.agent.logger');
      expect(requests[0].options.headers['x-log-level']).to.equal('warn');
      const payload = JSON.parse(requests[0].payload.toString());
      expect(payload).to.deep.equal({ m: 'something happened', st: 'Error: stack\n at foo' });
    });

    it('should send log without stack trace', () => {
      initAgentConnection();
      agentConnection.sendLogToAgent('info', 'hello world');
      expect(requests).to.have.lengthOf(1);
      const payload = JSON.parse(requests[0].payload.toString());
      expect(payload).to.deep.equal({ m: 'hello world' });

      if (requests[0].timeoutHandler) requests[0].timeoutHandler();
      requests[0].emit('error', new Error('swallowed'));
    });
  });

  describe('other agent endpoints', () => {
    it('sendProfiles should post to profiles path', done => {
      initAgentConnection();
      responseQueue.push({ statusCode: 200, body: 'ok' });

      agentConnection.sendProfiles({ profiles: [] }, err => {
        expect(err).to.not.exist;
        expect(requests[0].options.path).to.equal('/com.instana.plugin.nodejs/profiles.4711');
        done();
      });
    });

    it('sendProfiles should warn when 404 or PayloadTooLargeError occurs', done => {
      initAgentConnection();
      responseQueue.push({ statusCode: 404, body: '' });

      agentConnection.sendProfiles({ profiles: [] }, err => {
        expect(err).to.exist;
        expect(logger.warn).to.have.been.calledWithMatch(/autoProfiling/);

        // Also test payload too large for profiles
        agentConnection.sendProfiles({ data: 'x'.repeat(1024 * 1024 * 21) }, err2 => {
          expect(err2).to.exist;
          expect(logger.warn).to.have.been.calledWithMatch(/Profiles are too too large/);
          done();
        });
      });
    });

    it('sendAgentResponseToAgent should post to response path', done => {
      initAgentConnection();
      responseQueue.push({ statusCode: 200, body: 'ok' });

      agentConnection.sendAgentResponseToAgent('msg-123', { result: 'ok' }, (err, res) => {
        expect(err).to.not.exist;
        expect(res).to.equal('ok');
        expect(requests[0].options.path).to.equal('/com.instana.plugin.nodejs/response.4711?messageId=msg-123');
        done();
      });
    });

    it('sendTracingMetricsToAgent should post to /tracermetrics', done => {
      initAgentConnection();
      responseQueue.push({ statusCode: 200, body: 'ok' });

      agentConnection.sendTracingMetricsToAgent({ dropped: 0 }, err => {
        expect(err).to.not.exist;
        expect(requests[0].options.path).to.equal('/tracermetrics');
        done();
      });
    });

    it('sendEvent should post to /com.instana.plugin.generic.event', done => {
      initAgentConnection();
      responseQueue.push({ statusCode: 200, body: 'ok' });

      agentConnection.sendEvent({ title: 'test' }, (err, res) => {
        expect(err).to.not.exist;
        expect(res).to.equal('ok');
        expect(requests[0].options.path).to.equal('/com.instana.plugin.generic.event');
        done();
      });
    });

    it('sendAgentMonitoringEvent should post to agent-monitoring-event', done => {
      initAgentConnection();
      responseQueue.push({ statusCode: 200, body: 'ok' });

      agentConnection.sendAgentMonitoringEvent('code-1', 'cat-1', (err, res) => {
        expect(err).to.not.exist;
        expect(res).to.equal('ok');
        expect(requests[0].options.path).to.equal('/com.instana.plugin.generic.agent-monitoring-event');
        done();
      });
    });
  });

  describe('sendData edge cases & PayloadTooLargeError', () => {
    it('should handle sendData timeout', done => {
      initAgentConnection();

      agentConnection.sendSpans({
        spans: [{ n: 'span' }],
        target: { path: '/com.instana.plugin.nodejs/traces.4711' },
        cb: err => {
          expect(err).to.exist;
          expect(err.message).to.include('Ran into a timeout.');
          done();
        }
      });

      requests[0].timeoutHandler();
    });

    it('should handle payload larger than 20MB in sendSpans with array', done => {
      initAgentConnection();

      // Create large array of spans
      const largeSpans = [{ n: 'large.span', data: { big: 'x'.repeat(1024 * 1024 * 21) } }];

      agentConnection.sendSpans({
        spans: largeSpans,
        target: { path: '/com.instana.plugin.nodejs/traces.4711' },
        cb: err => {
          expect(err).to.exist;
          expect(err.name).to.equal('PayloadTooLargeError');
          expect(logger.warn).to.have.been.calledWithMatch(/A batch of spans have been rejected/);
          done();
        }
      });
    });

    it('should handle payload larger than 20MB in sendLogs', done => {
      initAgentConnection();

      const largeLogs = { data: 'x'.repeat(1024 * 1024 * 21) };

      agentConnection.sendLogs({
        logs: largeLogs,
        target: { path: '/v1/logs' },
        cb: err => {
          expect(err).to.not.exist;
          expect(logger.warn).to.have.been.calledWithMatch(
            /Failed to send logs to the agent because the payload is too large/
          );
          done();
        }
      });
    });

    it('should drop oversized log batches without an error and only warn once', done => {
      initAgentConnection();

      const largeLogs = { data: 'x'.repeat(1024 * 1024 * 21) };
      const tooLargeWarning = /Failed to send logs to the agent because the payload is too large/;
      const countTooLargeWarnings = () =>
        logger.warn.getCalls().filter(call => tooLargeWarning.test(call.args[0])).length;

      agentConnection.sendLogs({
        logs: largeLogs,
        target: { path: '/v1/logs' },
        cb: err1 => {
          expect(err1).to.not.exist;
          expect(countTooLargeWarnings()).to.equal(1);

          agentConnection.sendLogs({
            logs: largeLogs,
            target: { path: '/v1/logs' },
            cb: err2 => {
              // The second batch is also dropped without an error (so it is not re-queued), but not warned about again.
              expect(err2).to.not.exist;
              expect(countTooLargeWarnings()).to.equal(1);
              expect(logger.debug).to.have.been.calledWithMatch(
                /Dropping a batch of logs because the payload is too large/
              );
              // The payload is rejected before any HTTP request is made.
              expect(requests).to.have.lengthOf(0);
              done();
            }
          });
        }
      });
    });

    it('should still warn about too large logs after a too large batch of spans has been logged', done => {
      initAgentConnection();

      const largeData = 'x'.repeat(1024 * 1024 * 21);

      agentConnection.sendSpans({
        spans: [{ n: 'large.span', data: { big: largeData } }],
        target: { path: '/com.instana.plugin.nodejs/traces.4711' },
        cb: spanErr => {
          expect(spanErr).to.exist;
          expect(spanErr.name).to.equal('PayloadTooLargeError');

          agentConnection.sendLogs({
            logs: { data: largeData },
            target: { path: '/v1/logs' },
            cb: logErr => {
              expect(logErr).to.not.exist;
              expect(logger.warn).to.have.been.calledWithMatch(
                /Failed to send logs to the agent because the payload is too large/
              );
              done();
            }
          });
        }
      });
    });

    it('should handle cpuset file read error and large cpuset file', () => {
      const readFileSyncStub = sinon.stub();
      readFileSyncStub.onFirstCall().returns('x'.repeat(2500)); // Too large
      const err = new Error('Permission denied');
      err.code = 'EACCES';
      readFileSyncStub.onSecondCall().throws(err);
      const enoent = new Error('File not found');
      enoent.code = 'ENOENT';
      readFileSyncStub.onThirdCall().throws(enoent);

      const fakeLog = testUtils.createFakeLogger();
      sinon.spy(fakeLog, 'warn');

      agentConnection = proxyquire('@_local/collector/src/agentConnection', {
        '@instana/core': {
          util: { atMostOnce: (_name, fn) => fn, propertySizes: () => [] },
          uninstrumentedHttp: { http: { request: httpRequestStub, agent: {} } },
          uninstrumentedFs: { readFileSync: readFileSyncStub }
        },
        './agent/opts': agentOptsStub,
        './cmdline': { init: sinon.stub(), getCmdline: sinon.stub().returns({}) }
      });

      agentConnection.init({ logger: fakeLog, tracing: { otlp: { enabled: false } } }, pidStore);
      expect(fakeLog.warn).to.not.have.been.called;

      agentConnection.init({ logger: fakeLog, tracing: { otlp: { enabled: false } } }, pidStore);
      expect(fakeLog.warn).to.have.been.calledWithMatch(/cpuset file could not be read/);

      agentConnection.init({ logger: fakeLog, tracing: { otlp: { enabled: false } } }, pidStore);
    });

    it('should handle logger.debug fallback when logger.trace is not a function', done => {
      const loggerWithoutTrace = {
        debug: sinon.spy(),
        info: sinon.spy(),
        warn: sinon.spy(),
        error: sinon.spy()
      };

      initAgentConnection({ logger: loggerWithoutTrace });
      responseQueue.push({ statusCode: 200, body: '' });

      agentConnection.sendMetrics({
        data: { m: 1 },
        target: { path: '/com.instana.plugin.nodejs.4711' },
        cb: err => {
          expect(err).to.not.exist;
          expect(loggerWithoutTrace.debug).to.have.been.called;
          done();
        }
      });
    });
  });

  describe('downstream connection functions', () => {
    ['sendSpans', 'sendLogs', 'sendMetrics', 'sendEvent'].forEach(name => {
      it(`should export ${name}`, () => {
        initAgentConnection();
        expect(agentConnection[name]).to.be.a('function');
      });
    });
  });
});
