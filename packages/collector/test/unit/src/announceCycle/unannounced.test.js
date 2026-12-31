/*
 * (c) Copyright IBM Corp. 2022
 */

'use strict';

const chai = require('chai');
const proxyquire = require('proxyquire');
const sinon = require('sinon');
const sinonChai = require('sinon-chai');

const expect = chai.expect;
chai.use(sinonChai);

const { secrets, tracing, coreConfig } = require('@_local/core');
const { constants } = tracing;
const agentConnection = require('@_local/collector/src/agentConnection');
const testUtils = require('@_local/core/test/test_util');

describe('unannounced state', () => {
  let unannouncedState;

  let agentOptsStub;
  let agentConnectionStub;
  let tracingStub;
  let secretsStub;
  let pidStoreStub;

  describe('enter', () => {
    before(() => {
      agentOptsStub = {};
      agentConnectionStub = sinon.stub(agentConnection);
      tracingStub = sinon.stub(tracing);
      secretsStub = sinon.stub(secrets);
      pidStoreStub = sinon.stub();

      unannouncedState = proxyquire('../../../../src/announceCycle/unannounced', {
        '@instana/core': {
          secrets: secretsStub,
          tracing: tracingStub,
          coreConfig
        },
        '../agent/opts': agentOptsStub,
        '../agentConnection': agentConnectionStub
      });

      unannouncedState.init({ logger: testUtils.createFakeLogger() }, pidStoreStub);
      coreConfig.validators.init(testUtils.createFakeLogger());
    });

    afterEach(() => {
      agentConnectionStub.announceNodeCollector.reset();
      tracingStub.activate.reset();
      agentOptsStub.agentUuid = undefined;
      agentOptsStub.config = {};
    });

    after(() => {
      sinon.restore();
    });

    it('should transition to announced', done => {
      prepareAnnounceResponse({});
      unannouncedState.enter({
        transitionTo: nextState => {
          expect(nextState).to.equal('announced');
          done();
        }
      });
    });

    it('should use pid from response', done => {
      prepareAnnounceResponse({ pid: 42 });
      unannouncedState.enter({
        transitionTo: () => {
          expect(pidStoreStub.pid).to.equal(42);
          done();
        }
      });
    });

    it('should use agent UUID from response', done => {
      prepareAnnounceResponse({
        agentUuid: 'some agent uuid'
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.agentUuid).to.equal('some agent uuid');
          done();
        }
      });
    });

    it('should store secrets config in agentOpts.config', done => {
      prepareAnnounceResponse({
        secrets: {
          matcher: 'equals',
          list: ['hidden', 'opaque']
        }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config.secrets).to.deep.equal({
            matcherMode: 'equals',
            keywords: ['hidden', 'opaque']
          });
          done();
        }
      });
    });

    it('should store secrets config with different matcher modes', done => {
      prepareAnnounceResponse({
        secrets: {
          matcher: 'contains-ignore-case',
          list: ['password', 'token']
        }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config.secrets).to.deep.equal({
            matcherMode: 'contains-ignore-case',
            keywords: ['password', 'token']
          });
          done();
        }
      });
    });

    it('should handle empty secrets list', done => {
      prepareAnnounceResponse({
        secrets: {
          matcher: 'none',
          list: []
        }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config.secrets).to.deep.equal({
            matcherMode: 'none',
            keywords: []
          });
          done();
        }
      });
    });

    it('should not set secrets config when not provided by agent', done => {
      prepareAnnounceResponse({
        tracing: {
          enabled: true
        }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config.secrets).to.be.undefined;
          done();
        }
      });
    });

    it('should apply extra http header configuration from tracing attribute', done => {
      prepareAnnounceResponse({
        tracing: {
          'extra-http-headers': ['x-extra-header-1', 'X-Extra-Header-2']
        }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              http: {
                extraHttpHeadersToCapture: ['x-extra-header-1', 'x-extra-header-2']
              }
            }
          });
          done();
        }
      });
    });

    it('should apply extra http header configuration from legacy agent response', done => {
      prepareAnnounceResponse({
        extraHeaders: ['x-extra-header-3', 'X-Extra-Header-4']
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              http: {
                extraHttpHeadersToCapture: ['x-extra-header-3', 'x-extra-header-4']
              }
            }
          });
          done();
        }
      });
    });

    it('should use default values for kafka tracing configuration', done => {
      prepareAnnounceResponse({
        tracing: {
          kafka: {}
        }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              kafka: {
                traceCorrelation: constants.kafkaTraceCorrelationDefault
              }
            }
          });
          done();
        }
      });
    });

    it('should apply the kafka tracing configuration', done => {
      prepareAnnounceResponse({
        tracing: {
          kafka: {
            'trace-correlation': false
          }
        }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              kafka: {
                traceCorrelation: false
              }
            }
          });
          done();
        }
      });
    });

    it('should apply span batching configuration', done => {
      prepareAnnounceResponse({
        tracing: { 'span-batching-enabled': true }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              spanBatchingEnabled: true
            }
          });
          done();
        }
      });
    });

    it('should apply legacy span batching configuration', done => {
      prepareAnnounceResponse({ spanBatchingEnabled: true });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              spanBatchingEnabled: true
            }
          });
          done();
        }
      });
    });
    it('should  apply the configuration to ignore a single endpoint for a package', done => {
      prepareAnnounceResponse({
        tracing: {
          'ignore-endpoints': {
            redis: ['get']
          }
        }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              ignoreEndpoints: {
                redis: [{ methods: ['get'] }]
              }
            }
          });
          done();
        }
      });
    });

    it('should apply the configuration to ignore multiple endpoints for a package', done => {
      prepareAnnounceResponse({
        tracing: {
          'ignore-endpoints': {
            redis: ['SET', 'GET']
          }
        }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              ignoreEndpoints: {
                redis: [{ methods: ['set', 'get'] }]
              }
            }
          });
          done();
        }
      });
    });

    it('should apply tracing configuration to ignore specified endpoints across different packages', done => {
      prepareAnnounceResponse({
        tracing: {
          'ignore-endpoints': {
            REDIS: ['GET', 'SET'],
            dynamodb: ['query']
          }
        }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              ignoreEndpoints: {
                redis: [
                  {
                    methods: ['get', 'set']
                  }
                ],
                dynamodb: [
                  {
                    methods: ['query']
                  }
                ]
              }
            }
          });
          done();
        }
      });
    });

    it('should set ignoreEndpoints to null when the format is invalid', done => {
      prepareAnnounceResponse({
        tracing: {
          'ignore-endpoints': {
            REDIS: 'get|set',
            dynamodb: 'query'
          }
        }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              ignoreEndpoints: {
                redis: [],
                dynamodb: []
              }
            }
          });
          done();
        }
      });
    });
    it('should correctly set ignoreEndpoints when both string and object-based filtering applied', done => {
      prepareAnnounceResponse({
        tracing: {
          'ignore-endpoints': {
            kafka: [
              'consume',
              'publish',
              {
                endpoints: ['topic1', 'topic2'],
                methods: ['*']
              },
              {
                endpoints: ['topic3'],
                methods: ['publish']
              }
            ],
            redis: ['type', 'get']
          }
        }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              ignoreEndpoints: {
                kafka: [
                  { methods: ['consume', 'publish'] },
                  {
                    endpoints: ['topic1', 'topic2'],
                    methods: ['*']
                  },
                  {
                    endpoints: ['topic3'],
                    methods: ['publish']
                  }
                ],
                redis: [{ methods: ['type', 'get'] }]
              }
            }
          });
          done();
        }
      });
    });

    it('should correctly parse when the config contains spaces and capital casing', done => {
      prepareAnnounceResponse({
        tracing: {
          'ignore-endpoints': {
            'KAFKA  ': [
              {
                'Methods  ': ['*'],
                Endpoints: ['TOPIC1  ', 'topic2   ']
              },
              {
                METHODS: ['  PUBLISH'],
                '    endpoints': ['Topic3  ']
              }
            ]
          }
        }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              ignoreEndpoints: {
                kafka: [
                  { methods: ['*'], endpoints: ['topic1', 'topic2'] },
                  { methods: ['publish'], endpoints: ['topic3'] }
                ]
              }
            }
          });
          done();
        }
      });
    });

    it('should correctly handle when only object-based ignoreEndpoints are applied', done => {
      prepareAnnounceResponse({
        tracing: {
          'ignore-endpoints': {
            kafka: [
              {
                methods: ['*'],
                endpoints: ['topic1', 'topic2']
              },
              {
                methods: ['publish'],
                endpoints: ['topic3']
              }
            ]
          }
        }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              ignoreEndpoints: {
                kafka: [
                  { methods: ['*'], endpoints: ['topic1', 'topic2'] },
                  { methods: ['publish'], endpoints: ['topic3'] }
                ]
              }
            }
          });
          done();
        }
      });
    });

    it('should correctly handle ignoreEndpoints when only endpoints are provided without methods', done => {
      prepareAnnounceResponse({
        tracing: {
          'ignore-endpoints': {
            kafka: [
              {
                endpoints: ['topic1', 'topic2']
              }
            ]
          }
        }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              ignoreEndpoints: {
                kafka: [{ endpoints: ['topic1', 'topic2'] }]
              }
            }
          });
          done();
        }
      });
    });

    it('should correctly handle ignoreEndpoints when only methods are provided without endpoints', done => {
      prepareAnnounceResponse({
        tracing: {
          'ignore-endpoints': {
            kafka: [
              {
                methods: ['publish']
              }
            ]
          }
        }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              ignoreEndpoints: {
                kafka: [{ methods: ['publish'] }]
              }
            }
          });
          done();
        }
      });
    });

    it('should correctly parse ignoreEndpoints when methods are provided in string format without endpoints', done => {
      prepareAnnounceResponse({
        tracing: {
          'ignore-endpoints': {
            kafka: [
              {
                methods: 'publish'
              }
            ]
          }
        }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              ignoreEndpoints: {
                kafka: [{ methods: ['publish'] }]
              }
            }
          });
          done();
        }
      });
    });

    it('should correctly parse ignoreEndpoints when methods  and endpoints are provided in string format', done => {
      prepareAnnounceResponse({
        tracing: {
          'ignore-endpoints': {
            kafka: [
              {
                methods: 'publish',
                endpoints: 'topic1'
              }
            ]
          }
        }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              ignoreEndpoints: {
                kafka: [{ methods: ['publish'], endpoints: ['topic1'] }]
              }
            }
          });
          done();
        }
      });
    });

    it('should handle ignoreEndpoints with empty arrays gracefully', done => {
      prepareAnnounceResponse({
        tracing: {
          'ignore-endpoints': {
            kafka: []
          }
        }
      });

      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              ignoreEndpoints: {
                kafka: []
              }
            }
          });
          done();
        }
      });
    });

    it('should not accept when new fields are added', done => {
      prepareAnnounceResponse({
        tracing: {
          'ignore-endpoints': {
            kafka: [
              {
                methods: ['publish'],
                endpoints: ['topic1'],
                groups: ['group1']
              }
            ]
          }
        }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              ignoreEndpoints: {
                kafka: [{ methods: ['publish'], endpoints: ['topic1'] }]
              }
            }
          });
          done();
        }
      });
    });

    it('should ignore invalid data types in ignoreEndpoints', done => {
      prepareAnnounceResponse({
        tracing: {
          'ignore-endpoints': {
            kafka: [123, true, null, undefined]
          }
        }
      });

      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              ignoreEndpoints: { kafka: [] }
            }
          });
          done();
        }
      });
    });

    it('should ignore gracefully when deeply nested invalid structures', done => {
      prepareAnnounceResponse({
        tracing: {
          'ignore-endpoints': {
            kafka: [
              {
                endpoints: [{ topic: 'nestedTopic' }],
                methods: ['*']
              }
            ]
          }
        }
      });

      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              ignoreEndpoints: {}
            }
          });
          done();
        }
      });
    });

    it('should apply disable config from the agent response', done => {
      prepareAnnounceResponse({
        tracing: {
          disable: {
            logging: true
          }
        }
      });

      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              disable: { groups: ['logging'] }
            }
          });
          done();
        }
      });
    });

    it('should not apply disable config if tracing is missing', done => {
      prepareAnnounceResponse({});

      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({});
          done();
        }
      });
    });

    it('should apply disable config with multiple technologies', done => {
      prepareAnnounceResponse({
        tracing: {
          disable: {
            logging: true,
            redis: true
          }
        }
      });

      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              disable: { groups: ['logging'], instrumentations: ['redis'] }
            }
          });
          done();
        }
      });
    });

    it('should apply empty disable config when invalid format provided', done => {
      prepareAnnounceResponse({
        tracing: {
          disable: { logging: 'invalid' }
        }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: { disable: {} }
          });
          done();
        }
      });
    });

    it('should apply disable config correctly while it contains false values', done => {
      prepareAnnounceResponse({
        tracing: {
          disable: {
            logging: true,
            redis: false
          }
        }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: { disable: { groups: ['logging'], instrumentations: ['!redis'] } }
          });
          done();
        }
      });
    });

    it('should normalize disable config with mixed true/false values', done => {
      prepareAnnounceResponse({
        tracing: {
          disable: {
            http: true,
            databases: false,
            logging: true
          }
        }
      });
      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: { disable: { groups: ['!databases', 'logging'], instrumentations: ['http'] } }
          });
          done();
        }
      });
    });

    it('should apply empty logging object', done => {
      prepareAnnounceResponse({
        tracing: {
          disable: {}
        }
      });

      unannouncedState.enter({
        transitionTo: () => {
          expect(agentOptsStub.config).to.deep.equal({
            tracing: {
              disable: {}
            }
          });
          done();
        }
      });
    });

    describe('applyStackTraceConfiguration', () => {
      it('should apply stack trace mode from agent response', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'stack-trace': 'all'
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                stackTrace: 'all'
              }
            });
            done();
          }
        });
      });

      it('should apply stack trace length from agent response', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'stack-trace-length': 15
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                stackTraceLength: 15
              }
            });
            done();
          }
        });
      });

      it('should apply both stack trace mode and length from agent response (mixed case)', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'stack-trace': 'eRrOr',
              'stack-trace-length': 25
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                stackTrace: 'error',
                stackTraceLength: 25
              }
            });
            done();
          }
        });
      });

      it('should normalize stack trace mode to lowercase', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'stack-trace': 'ERROR'
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                stackTrace: 'error'
              }
            });
            done();
          }
        });
      });

      it('should handle none stack trace mode', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'stack-trace': 'none'
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                stackTrace: 'none'
              }
            });
            done();
          }
        });
      });

      it('should not apply stack trace config when tracing.global is missing', done => {
        prepareAnnounceResponse({
          tracing: {}
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({});
            done();
          }
        });
      });

      it('should not apply stack trace config when tracing is missing', done => {
        prepareAnnounceResponse({});
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({});
            done();
          }
        });
      });

      it('should handle invalid stack trace mode gracefully', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'stack-trace': 'invalid-mode'
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({});
            done();
          }
        });
      });

      it('should handle invalid stack trace length gracefully', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'stack-trace-length': 'not-a-number'
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({});
            done();
          }
        });
      });

      it('should handle negative stack trace length gracefully', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'stack-trace-length': -5
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                stackTraceLength: 5
              }
            });
            done();
          }
        });
      });

      it('should handle zero stack trace length', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'stack-trace-length': 0
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                stackTraceLength: 0
              }
            });
            done();
          }
        });
      });

      it('should apply valid config and ignore invalid config', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'stack-trace': 'all',
              'stack-trace-length': 'invalid'
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                stackTrace: 'all'
              }
            });
            done();
          }
        });
      });

      it('should handle empty global object', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {}
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({});
            done();
          }
        });
      });
    });

    describe('HTTP exit configuration', () => {
      it('should apply classify-all-4xx-as-errors configuration', done => {
        prepareAnnounceResponse({
          tracing: {
            http: {
              exit: {
                'classify-all-4xx-as-errors': true
              }
            }
          }
        });

        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                http: {
                  exit: {
                    classifyAll4xxAsErrors: true
                  }
                }
              }
            });
            done();
          }
        });
      });

      it('should apply classify-as-errors configuration', done => {
        prepareAnnounceResponse({
          tracing: {
            http: {
              exit: {
                'classify-as-errors': [401, 403]
              }
            }
          }
        });

        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                http: {
                  exit: {
                    classifyAsErrors: [401, 403]
                  }
                }
              }
            });
            done();
          }
        });
      });

      it('should apply both HTTP exit configuration options', done => {
        prepareAnnounceResponse({
          tracing: {
            http: {
              exit: {
                'classify-all-4xx-as-errors': true,
                'classify-as-errors': [401, 403]
              }
            }
          }
        });

        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                http: {
                  exit: {
                    classifyAll4xxAsErrors: true,
                    classifyAsErrors: [401, 403]
                  }
                }
              }
            });
            done();
          }
        });
      });

      it('should preserve extra HTTP header configuration when applying HTTP exit configuration', done => {
        prepareAnnounceResponse({
          tracing: {
            'extra-http-headers': ['X-Test'],
            http: {
              exit: {
                'classify-all-4xx-as-errors': true,
                'classify-as-errors': [401, 403]
              }
            }
          }
        });

        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                http: {
                  extraHttpHeadersToCapture: ['x-test'],
                  exit: {
                    classifyAll4xxAsErrors: true,
                    classifyAsErrors: [401, 403]
                  }
                }
              }
            });
            done();
          }
        });
      });

      it('should not apply HTTP exit configuration when tracing.http is missing', done => {
        prepareAnnounceResponse({
          tracing: {}
        });

        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({});
            done();
          }
        });
      });

      it('should ignore invalid classify-as-errors values', done => {
        prepareAnnounceResponse({
          tracing: {
            http: {
              exit: {
                'classify-as-errors': ['abc', 200, 401, 500]
              }
            }
          }
        });

        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                http: {
                  exit: {
                    classifyAsErrors: [401]
                  }
                }
              }
            });
            done();
          }
        });
      });

      it('should preserve existing HTTP exit configuration when only classify-all-4xx-as-errors is provided', done => {
        agentOptsStub.config = {
          tracing: {
            http: {
              exit: {
                classifyAsErrors: [401]
              }
            }
          }
        };

        prepareAnnounceResponse({
          tracing: {
            http: {
              exit: {
                'classify-all-4xx-as-errors': true
              }
            }
          }
        });

        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                http: {
                  exit: {
                    classifyAll4xxAsErrors: true,
                    classifyAsErrors: [401]
                  }
                }
              }
            });
            done();
          }
        });
      });

      it('should ignore HTTP exit configuration when exit is missing', done => {
        prepareAnnounceResponse({
          tracing: {
            http: {}
          }
        });

        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({});
            done();
          }
        });
      });
    });

    describe('applyW3cDisableConfiguration', () => {
      it('should apply disable-w3c-correlation from agent response', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'disable-w3c-correlation': true
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                disableW3cCorrelation: true
              }
            });
            done();
          }
        });
      });

      it('should apply disable-w3c-propagation from agent response', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'disable-w3c-propagation': true
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                disableW3cPropagation: true
              }
            });
            done();
          }
        });
      });

      it('should apply disable-w3c (shorthand) and set both flags', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'disable-w3c': true
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                disableW3cCorrelation: true,
                disableW3cPropagation: true
              }
            });
            done();
          }
        });
      });

      it('should apply all three W3C flags when all are set', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'disable-w3c-correlation': true,
              'disable-w3c-propagation': true,
              'disable-w3c': true
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                disableW3cCorrelation: true,
                disableW3cPropagation: true
              }
            });
            done();
          }
        });
      });

      it('should not apply W3C config when value is false', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'disable-w3c-correlation': false,
              'disable-w3c-propagation': false
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({});
            done();
          }
        });
      });

      it('should ignore non-boolean W3C config values', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'disable-w3c-correlation': 'yes',
              'disable-w3c-propagation': 1
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({});
            done();
          }
        });
      });

      it('should not apply W3C config when tracing.global is missing', done => {
        prepareAnnounceResponse({
          tracing: {}
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({});
            done();
          }
        });
      });

      it('should not apply W3C config when tracing is missing', done => {
        prepareAnnounceResponse({});
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({});
            done();
          }
        });
      });

      it('should apply disable-w3c-baggage from agent response', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'disable-w3c-baggage': true
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                disableW3cBaggage: true
              }
            });
            done();
          }
        });
      });

      it('should not apply disable-w3c-baggage when value is false', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'disable-w3c-baggage': false
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({});
            done();
          }
        });
      });

      it('should apply capture-w3c-baggage as parsed key array', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'capture-w3c-baggage': 'userId,isPremium'
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                captureW3cBaggage: ['userId', 'isPremium']
              }
            });
            done();
          }
        });
      });

      it('should trim whitespace in capture-w3c-baggage keys', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'capture-w3c-baggage': ' userId , isPremium '
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                captureW3cBaggage: ['userId', 'isPremium']
              }
            });
            done();
          }
        });
      });

      it('should not apply capture-w3c-baggage when value is empty string', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'capture-w3c-baggage': ''
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({});
            done();
          }
        });
      });

      it('should not apply capture-w3c-baggage when value is not a string', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'capture-w3c-baggage': 42
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({});
            done();
          }
        });
      });
    });

    describe('OTLP exporter configuration', () => {
      it('should apply OTLP exporter configuration when enabled is true', done => {
        prepareAnnounceResponse({
          tracing: {
            otlp: {
              enabled: true
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                otlp: {
                  enabled: true
                }
              }
            });
            done();
          }
        });
      });

      it('should apply OTLP exporter configuration when enabled is false', done => {
        prepareAnnounceResponse({
          tracing: {
            otlp: {
              enabled: false
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                otlp: {
                  enabled: false
                }
              }
            });
            done();
          }
        });
      });

      it('should preserve existing OTLP configuration when tracing.otlp is missing', done => {
        agentOptsStub.config = {
          tracing: {
            otlp: {
              enabled: true,
              port: 4318
            }
          }
        };

        prepareAnnounceResponse({
          tracing: {}
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                otlp: {
                  enabled: true,
                  port: 4318
                }
              }
            });
            done();
          }
        });
      });

      it('should create tracing.otlp object but not set enabled when enabled is missing', done => {
        prepareAnnounceResponse({
          tracing: {
            otlp: {}
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                otlp: {}
              }
            });
            done();
          }
        });
      });

      it('should preserve existing OTLP configuration when enabled is null', done => {
        agentOptsStub.config = {
          tracing: {
            otlp: {
              enabled: true,
              port: 4318
            }
          }
        };

        prepareAnnounceResponse({
          tracing: {
            otlp: {
              enabled: null
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                otlp: {
                  enabled: true,
                  port: 4318
                }
              }
            });
            done();
          }
        });
      });

      it('should preserve existing OTLP configuration when enabled is undefined', done => {
        agentOptsStub.config = {
          tracing: {
            otlp: {
              enabled: false,
              port: 4318
            }
          }
        };

        prepareAnnounceResponse({
          tracing: {
            otlp: {}
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                otlp: {
                  enabled: false,
                  port: 4318
                }
              }
            });
            done();
          }
        });
      });

      it('should normalize non-boolean enabled values provided by the agent', done => {
        prepareAnnounceResponse({
          tracing: {
            otlp: {
              enabled: 'true'
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                otlp: {
                  enabled: true
                }
              }
            });
            done();
          }
        });
      });

      it('should ignore an invalid enabled value and keep the existing value', done => {
        agentOptsStub.config = { tracing: { otlp: { enabled: true, port: 4318 } } };

        prepareAnnounceResponse({
          tracing: {
            otlp: {
              enabled: 'maybe'
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({ tracing: { otlp: { enabled: true, port: 4318 } } });
            done();
          }
        });
      });

      it('should apply endpoint, traces/logs endpoints and headers', done => {
        prepareAnnounceResponse({
          tracing: {
            otlp: {
              enabled: true,
              endpoint: 'http://otel-collector:4318',
              headers: { 'api-key': 'secret123', 'x-tenant-id': 'tenant1' },
              traces: { endpoint: 'http://instana-agent:4318/v1/traces' },
              logs: { endpoint: 'http://instana-agent:4318/v1/logs' }
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                otlp: {
                  enabled: true,
                  endpoint: 'http://otel-collector:4318',
                  headers: { 'api-key': 'secret123', 'x-tenant-id': 'tenant1' },
                  traces: { endpoint: 'http://instana-agent:4318/v1/traces' },
                  logs: { endpoint: 'http://instana-agent:4318/v1/logs' }
                }
              }
            });
            done();
          }
        });
      });

      it('should accept headers in the OTEL_EXPORTER_OTLP_HEADERS format', done => {
        prepareAnnounceResponse({
          tracing: {
            otlp: {
              headers: 'api-key=secret123,x-tenant-id=tenant1'
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config.tracing.otlp.headers).to.deep.equal({
              'api-key': 'secret123',
              'x-tenant-id': 'tenant1'
            });
            done();
          }
        });
      });

      it('should ignore invalid endpoints and headers', done => {
        prepareAnnounceResponse({
          tracing: {
            otlp: {
              enabled: true,
              endpoint: 'otel-collector:4318',
              headers: 'invalid',
              traces: { endpoint: 'ftp://secret-host/v1/traces' },
              logs: { endpoint: 'http://instana-agent:4318/v1/logs' }
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                otlp: {
                  enabled: true,
                  logs: { endpoint: 'http://instana-agent:4318/v1/logs' }
                }
              }
            });

            done();
          }
        });
      });

      it('should create the nested traces/logs objects only if they are valid', done => {
        prepareAnnounceResponse({
          tracing: {
            otlp: {
              traces: { endpoint: 'not a url' },
              logs: {}
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({ tracing: { otlp: {} } });
            done();
          }
        });
      });

      it('should override only tracing.otlp.enabled and preserve existing sibling properties', done => {
        agentOptsStub.config = {
          tracing: {
            otlp: {
              enabled: false,
              port: 9999
            },
            kafka: {
              traceCorrelation: false
            }
          }
        };

        prepareAnnounceResponse({
          tracing: {
            otlp: {
              enabled: true
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                otlp: {
                  enabled: true,
                  port: 9999
                },
                kafka: {
                  traceCorrelation: false
                }
              }
            });
            done();
          }
        });
      });
    });

    describe('applyPollRateConfiguration', () => {
      it('should store pollRate (seconds) as metrics.transmissionDelay (ms) in agentOpts.config', done => {
        prepareAnnounceResponse({ pollRate: 5 });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              metrics: { transmissionDelay: 5000 }
            });
            done();
          }
        });
      });

      it('should store pollRate of 1 as 1000ms', done => {
        prepareAnnounceResponse({ pollRate: 1 });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config.metrics.transmissionDelay).to.equal(1000);
            done();
          }
        });
      });

      it('should store pollRate of 60 as 60000ms', done => {
        prepareAnnounceResponse({ pollRate: 60 });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config.metrics.transmissionDelay).to.equal(60000);
            done();
          }
        });
      });

      it('should snap an invalid pollRate to the nearest allowed value', done => {
        // 7 seconds = 7000ms — nearest allowed is 5000ms
        prepareAnnounceResponse({ pollRate: 7 });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config.metrics.transmissionDelay).to.equal(5000);
            done();
          }
        });
      });

      it('should not set metrics.transmissionDelay when pollRate is absent', done => {
        prepareAnnounceResponse({});
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config.metrics).to.be.undefined;
            done();
          }
        });
      });

      it('should not set metrics.transmissionDelay when pollRate is null', done => {
        prepareAnnounceResponse({ pollRate: null });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config.metrics).to.be.undefined;
            done();
          }
        });
      });

      it('should not override existing metrics config from other sources when pollRate is absent', done => {
        agentOptsStub.config = { metrics: { transmissionDelay: 30000 } };
        prepareAnnounceResponse({});
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config.metrics.transmissionDelay).to.equal(30000);
            done();
          }
        });
      });
    });

    describe('applyDbBindVariablesConfiguration', () => {
      it('should apply disable=true and allowed-columns from agent response', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'db-bind-variables': {
                disable: true,
                'allowed-columns': ['order_id', 'username']
              }
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                dbBindVariables: { disable: true, allowedColumns: ['order_id', 'username'] }
              }
            });
            done();
          }
        });
      });

      it('should apply disable=false with no allowed-columns', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'db-bind-variables': {
                disable: false
              }
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                dbBindVariables: { disable: false }
              }
            });
            done();
          }
        });
      });

      it('should trim whitespace and filter blank entries in allowed-columns', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'db-bind-variables': {
                disable: false,
                'allowed-columns': [' order_id ', '', '  ', 'username ']
              }
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                dbBindVariables: { disable: false, allowedColumns: ['order_id', 'username'] }
              }
            });
            done();
          }
        });
      });

      it('should ignore disable when disable value is invalid', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'db-bind-variables': {
                disable: 'yes',
                'allowed-columns': ['order_id']
              }
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                dbBindVariables: { allowedColumns: ['order_id'] }
              }
            });
            done();
          }
        });
      });

      it('should not apply config when db-bind-variables is null', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'db-bind-variables': null
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config.tracing).to.be.undefined;
            done();
          }
        });
      });

      it('should not apply config when db-bind-variables is absent from tracing.global', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {}
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({});
            done();
          }
        });
      });

      it('should not apply config when tracing.global is missing', done => {
        prepareAnnounceResponse({
          tracing: {}
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({});
            done();
          }
        });
      });

      it('should not apply config when tracing is missing', done => {
        prepareAnnounceResponse({});
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({});
            done();
          }
        });
      });

      it('should not set fields when db-bind-variables is an empty object', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'db-bind-variables': {}
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                dbBindVariables: {}
              }
            });
            done();
          }
        });
      });
    });

    describe('applyServerTimingConfiguration', () => {
      it('should set disableServerTiming when disable-server-timing is true in tracing.global', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'disable-server-timing': true
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                disableServerTiming: true
              }
            });
            done();
          }
        });
      });

      it('should set disableServerTiming to false when disable-server-timing is false', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'disable-server-timing': false
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                disableServerTiming: false
              }
            });
            done();
          }
        });
      });

      it('should set disableServerTiming to false when disable-server-timing is the string "false"', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'disable-server-timing': 'false'
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                disableServerTiming: false
              }
            });
            done();
          }
        });
      });

      it('should not set disableServerTiming when disable-server-timing is null', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'disable-server-timing': null
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({});
            done();
          }
        });
      });

      it('should not set disableServerTiming when disable-server-timing is a non-boolean truthy value', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'disable-server-timing': 'yes'
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({});
            done();
          }
        });
      });

      it('should not set disableServerTiming when tracing.global is missing', done => {
        prepareAnnounceResponse({
          tracing: {}
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({});
            done();
          }
        });
      });

      it('should not set disableServerTiming when tracing is missing', done => {
        prepareAnnounceResponse({});
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({});
            done();
          }
        });
      });

      it('should set disableServerTiming alongside other global config', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {
              'disable-server-timing': true,
              'stack-trace': 'error'
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                disableServerTiming: true,
                stackTrace: 'error'
              }
            });
            done();
          }
        });
      });
    });

    describe('applySamplingConfiguration', () => {
      it('should apply sampling rate from agent response', done => {
        prepareAnnounceResponse({
          tracing: {
            sampling: {
              rate: 50
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                sampling: {
                  rate: 50,
                  type: 1,
                  threshold: '36028797018963968',
                  precision: 4
                }
              }
            });
            done();
          }
        });
      });

      it('should apply rate and ignore threshold, type, precision when rate is present', done => {
        prepareAnnounceResponse({
          tracing: {
            sampling: {
              rate: 50,
              type: 1,
              threshold: 100,
              precision: 4
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                sampling: {
                  rate: 50,
                  type: 1,
                  threshold: '36028797018963968',
                  precision: 4
                }
              }
            });
            done();
          }
        });
      });

      it('should apply threshold, type, precision when rate is not present (TVM usecase)', done => {
        prepareAnnounceResponse({
          tracing: {
            sampling: {
              type: 'random',
              threshold: 50,
              precision: 2
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                sampling: {
                  type: 1,
                  threshold: '50',
                  precision: 2
                }
              }
            });
            done();
          }
        });
      });

      it('should reject sampling when rate is invalid in agent response', done => {
        prepareAnnounceResponse({
          tracing: {
            sampling: {
              rate: 0
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config.tracing?.sampling).to.be.undefined;
            done();
          }
        });
      });

      it('should fall back to defaults for invalid threshold properties', done => {
        prepareAnnounceResponse({
          tracing: {
            sampling: {
              type: 'INVALID_TYPE',
              threshold: 'not-a-number',
              precision: -5
            }
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({
              tracing: {
                sampling: {
                  type: 1,
                  threshold: '0',
                  precision: 4
                }
              }
            });
            done();
          }
        });
      });

      it('should not set sampling config when not provided by agent', done => {
        prepareAnnounceResponse({
          tracing: {
            global: {}
          }
        });
        unannouncedState.enter({
          transitionTo: () => {
            expect(agentOptsStub.config).to.deep.equal({});
            done();
          }
        });
      });
    });

    function prepareAnnounceResponse(announceResponse) {
      agentConnectionStub.announceNodeCollector.callsArgWithAsync(0, null, JSON.stringify(announceResponse));
    }
  });
});
