/*
 * (c) Copyright IBM Corp. 2021
 * (c) Copyright Instana Inc. and contributors 2016
 */

/* eslint-disable no-useless-concat */

'use strict';

const expect = require('chai').expect;
const fail = require('assert').fail;
const util = require('util');

const config = require('../config');
const { isCI, createFakeLogger } = require('../test_util');
const { LOG_LEVEL } = require('../../src/util/constants');

const {
  findCallback,
  generateRandomId,
  generateRandomSpanId,
  generateRandomTraceId,
  getStackTrace,
  readTraceContextFromBuffer,
  sanitizeConnectionStr,
  setErrorDetails,
  unsignedHexStringToBuffer,
  unsignedHexStringsToBuffer
} = require('../../src/tracing/tracingUtil');

const tracingUtil = require('../../src/tracing/tracingUtil');

describe('tracing/tracingUtil', () => {
  describe('generate random IDs', function () {
    this.timeout(config.getTestTimeout() * 10);

    // Maintenance note (128-bit-trace-ids): The following line checks that 64 bit (16 char) IDs are generated okay. We
    // need to replace the third parameter with 32 once we switch to 128 bit trace IDs.
    testRandomIds('trace', generateRandomTraceId, 16);

    testRandomIds('span', generateRandomSpanId, 16);

    // Maintenance note (128-bit-trace-ids): The following line checks that 128 bit (32 char) IDs are generated okay,
    // although we do not yet need 128 bit IDs (yet). It can be removed once trace IDs are switched to 128 bit length.
    testRandomIds('128 bit', generateRandomId.bind(null, 32), 32);

    const validIdRegex = /^[a-f0-9]+$/;

    function testRandomIds(idType, genFn, expectedLength) {
      it(`must generate unique and wellformed ${idType} IDs`, () => {
        const iterations = 20000;
        const generatedIds = [];
        for (let i = 0; i < iterations; i++) {
          generatedIds[i] = genFn();
          expect(generatedIds[i]).to.be.a('string');
          expect(generatedIds[i].length).to.equal(expectedLength);
          expect(generatedIds[i]).to.match(validIdRegex);
        }

        // verify that the generated IDs are unique
        for (let i = 0; i < iterations; i++) {
          for (let j = i + 1; j < iterations; j++) {
            // eslint-disable-next-line eqeqeq
            if (generatedIds[i] == generatedIds[j]) {
              fail(
                // actual
                generatedIds[j],
                // expected
                `an ID != ${generatedIds[j]}`,
                // message
                `found a non-unique ID at indices ${i} and ${j}: ${generatedIds[i]} === ${generatedIds[j]}`
              );
            }
          }
        }
      });
    }
  });

  describe('benchmark ID generation', function () {
    this.timeout(config.getTestTimeout() * 4);

    // generate one million IDs each (64 bit/16 chars, 128 bit/32 chars)
    const iterations = 1000000;
    const maxAcceptableDuration = isCI() ? 50000 : 10000;

    microBenchmark(16);
    microBenchmark(32);

    function microBenchmark(length) {
      it(`with hex IDs that are ${length} characters long`, () => {
        const start = Date.now();
        for (let i = 0; i < iterations; i++) {
          generateRandomSpanId(length);
        }
        const duration = Date.now() - start;
        expect(duration).to.be.lte(maxAcceptableDuration);
      });
    }
  });

  describe('trace/span ID conversion', () => {
    describe('unsigned hex string to buffer', () => {
      it('64 bit/16 chars to 8 byte buffer', () => {
        verifyBuffers(
          unsignedHexStringToBuffer('8000000000000000'),
          Buffer.from([0x80, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00])
        );
        verifyBuffers(
          unsignedHexStringToBuffer('8000000000000001'),
          Buffer.from([0x80, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x01])
        );
        verifyBuffers(
          unsignedHexStringToBuffer('ffffffffffffffef'),
          Buffer.from([0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xef])
        );
        verifyBuffers(
          unsignedHexStringToBuffer('fffffffffffffff0'),
          Buffer.from([0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xf0])
        );
        verifyBuffers(
          unsignedHexStringToBuffer('fffffffffffffff1'),
          Buffer.from([0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xf1])
        );
        verifyBuffers(
          unsignedHexStringToBuffer('fffffffffffffffe'),
          Buffer.from([0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xfe])
        );
        verifyBuffers(
          unsignedHexStringToBuffer('ffffffffffffffff'),
          Buffer.from([0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff])
        );

        verifyBuffers(
          unsignedHexStringToBuffer('0000000000000000'),
          Buffer.from([0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00])
        );
        verifyBuffers(
          unsignedHexStringToBuffer('0000000000000001'),
          Buffer.from([0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x01])
        );
        verifyBuffers(
          unsignedHexStringToBuffer('000000000000000f'),
          Buffer.from([0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x0f])
        );
        verifyBuffers(
          unsignedHexStringToBuffer('0000000000000010'),
          Buffer.from([0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x10])
        );
        verifyBuffers(
          unsignedHexStringToBuffer('7ffffffffffffffe'),
          Buffer.from([0x7f, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xfe])
        );
        verifyBuffers(
          unsignedHexStringToBuffer('7fffffffffffffff'),
          Buffer.from([0x7f, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff])
        );
      });

      it('128 bit/32 chars to 16 byte buffer', () => {
        verifyBuffers(
          unsignedHexStringToBuffer('8000000000000000' + '7ffffffffffffffe'),
          Buffer.from([0x80, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x7f, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xfe])
        );
      });
    });

    describe('buffer to unsigned hex strings', () => {
      it('with 64 bit trace ID (first 8 bytes are zero)', () => {
        // prettier-ignore
        expect(readTraceContextFromBuffer(
          Buffer.from(
            [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, //
              0x80, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, //
              0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff //
            ])
        )
        ).to.deep.equal({ t: '8000000000000000', s: 'ffffffffffffffff' });
        // prettier-ignore
        expect(readTraceContextFromBuffer(
          Buffer.from(
            [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, //
              0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x01, //
              0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x02 //
            ])
        )
        ).to.deep.equal({ t: '0000000000000001', s: '0000000000000002' });
        // prettier-ignore
        expect(readTraceContextFromBuffer(
          Buffer.from(
            [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, //
              0x7f, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, //
              0x0f, 0x0f, 0x0f, 0x0f, 0x0f, 0x0f, 0x0f, 0x0f //
            ])
        )
        ).to.deep.equal({ t: '7fffffffffffffff', s: '0f0f0f0f0f0f0f0f' });
      });

      it('with 128 bit trace ID (first 8 bytes contain at least one non-null byte)', () => {
        // prettier-ignore
        expect(readTraceContextFromBuffer(
          Buffer.from(
            [0xf0, 0xf0, 0xf0, 0xf0, 0xf0, 0xf0, 0xf0, 0xf0, //
              0x80, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, //
              0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff //
            ])
        )
        ).to.deep.equal({ t: 'f0f0f0f0f0f0f0f0' + '8000000000000000', s: 'ffffffffffffffff' });
        // prettier-ignore
        expect(readTraceContextFromBuffer(
          Buffer.from(
            [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x01, //
              0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x02, //
              0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x03 //
            ])
        )
        ).to.deep.equal({ t: '0000000000000001' + '0000000000000002', s: '0000000000000003' });
        // prettier-ignore
        expect(readTraceContextFromBuffer(
          Buffer.from(
            [0xf0, 0xf0, 0xf0, 0xf0, 0xf0, 0xf0, 0xf0, 0xf0, //
              0x7f, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, //
              0x0f, 0x0f, 0x0f, 0x0f, 0x0f, 0x0f, 0x0f, 0x0f //
            ])
        )
        ).to.deep.equal({ t: 'f0f0f0f0f0f0f0f0' + '7fffffffffffffff', s: '0f0f0f0f0f0f0f0f' });
      });
    });

    describe('roundtrips', () => {
      it('hex string -> buffer -> hex string roundtrip (span ID)', () => {
        expect(hexString2Buffer2HexStringSpanId('8000000000000000')).to.equal('8000000000000000');
        expect(hexString2Buffer2HexStringSpanId('8000000000000001')).to.equal('8000000000000001');
        expect(hexString2Buffer2HexStringSpanId('ffffffffffffffef')).to.equal('ffffffffffffffef');
        expect(hexString2Buffer2HexStringSpanId('fffffffffffffff0')).to.equal('fffffffffffffff0');
        expect(hexString2Buffer2HexStringSpanId('fffffffffffffff1')).to.equal('fffffffffffffff1');
        expect(hexString2Buffer2HexStringSpanId('fffffffffffffffe')).to.equal('fffffffffffffffe');
        expect(hexString2Buffer2HexStringSpanId('ffffffffffffffff')).to.equal('ffffffffffffffff');
        expect(hexString2Buffer2HexStringSpanId('0000000000000000')).to.equal('0000000000000000');
        expect(hexString2Buffer2HexStringSpanId('0000000000000001')).to.equal('0000000000000001');
        expect(hexString2Buffer2HexStringSpanId('000000000000000f')).to.equal('000000000000000f');
        expect(hexString2Buffer2HexStringSpanId('0000000000000010')).to.equal('0000000000000010');
        expect(hexString2Buffer2HexStringSpanId('7ffffffffffffffe')).to.equal('7ffffffffffffffe');
        expect(hexString2Buffer2HexStringSpanId('7fffffffffffffff')).to.equal('7fffffffffffffff');
      });

      it('hex string -> buffer -> hex string roundtrip (trace ID 64 bit)', () => {
        expect(hexString2Buffer2HexStringTraceId64('8000000000000000')).to.equal('8000000000000000');
        expect(hexString2Buffer2HexStringTraceId64('8000000000000001')).to.equal('8000000000000001');
        expect(hexString2Buffer2HexStringTraceId64('ffffffffffffffef')).to.equal('ffffffffffffffef');
        expect(hexString2Buffer2HexStringTraceId64('fffffffffffffff0')).to.equal('fffffffffffffff0');
        expect(hexString2Buffer2HexStringTraceId64('fffffffffffffff1')).to.equal('fffffffffffffff1');
        expect(hexString2Buffer2HexStringTraceId64('fffffffffffffffe')).to.equal('fffffffffffffffe');
        expect(hexString2Buffer2HexStringTraceId64('ffffffffffffffff')).to.equal('ffffffffffffffff');
        expect(hexString2Buffer2HexStringTraceId64('0000000000000000')).to.equal('0000000000000000');
        expect(hexString2Buffer2HexStringTraceId64('0000000000000001')).to.equal('0000000000000001');
        expect(hexString2Buffer2HexStringTraceId64('000000000000000f')).to.equal('000000000000000f');
        expect(hexString2Buffer2HexStringTraceId64('0000000000000010')).to.equal('0000000000000010');
        expect(hexString2Buffer2HexStringTraceId64('7ffffffffffffffe')).to.equal('7ffffffffffffffe');
        expect(hexString2Buffer2HexStringTraceId64('7fffffffffffffff')).to.equal('7fffffffffffffff');
      });

      it('hex string -> buffer -> hex string roundtrip (trace ID 128 bit)', () => {
        expect(hexString2Buffer2HexStringTraceId128('8000000000000000' + '8000000000000001')).to.equal(
          '8000000000000000' + '8000000000000001'
        );
        expect(hexString2Buffer2HexStringTraceId128('ffffffffffffffef' + 'fffffffffffffff0')).to.equal(
          'ffffffffffffffef' + 'fffffffffffffff0'
        );
        expect(hexString2Buffer2HexStringTraceId128('fffffffffffffff1' + 'fffffffffffffffe')).to.equal(
          'fffffffffffffff1' + 'fffffffffffffffe'
        );

        // As long as we support 64 bit trace IDs on the wire and not 128 bit trace IDs, it is actually correct that
        // the all-zero hi trace ID part gets lost in the round trip.
        expect(hexString2Buffer2HexStringTraceId128('0000000000000000' + 'ffffffffffffffff')).to.equal(
          'ffffffffffffffff'
        );

        expect(hexString2Buffer2HexStringTraceId128('ffffffffffffffff' + '0000000000000000')).to.equal(
          'ffffffffffffffff' + '0000000000000000'
        );
        expect(hexString2Buffer2HexStringTraceId128('0000000000000001' + '000000000000000f')).to.equal(
          '0000000000000001' + '000000000000000f'
        );
        expect(hexString2Buffer2HexStringTraceId128('7ffffffffffffffe' + '0000000000000010')).to.equal(
          '7ffffffffffffffe' + '0000000000000010'
        );
        expect(hexString2Buffer2HexStringTraceId128('7fffffffffffffff' + '8000000000000000')).to.equal(
          '7fffffffffffffff' + '8000000000000000'
        );
      });

      it('buffer -> hex string -> buffer roundtrip (128 bit trace ID)', () => {
        // prettier-ignore
        verifyBuffer2HexStrings2Buffer(
          [0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, //
            0x08, 0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x0e, 0x0f, //
            0x10, 0x11, 0x12, 0x13, 0x14, 0x15, 0x00, 0x01 //
          ]
        );
      });

      it('buffer -> hex string -> buffer roundtrip (64 bit trace ID)', () => {
        // prettier-ignore
        verifyBuffer2HexStrings2Buffer(
          [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, //
            0x08, 0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x0e, 0x0f, //
            0x10, 0x11, 0x12, 0x13, 0x14, 0x15, 0x00, 0x01 //
          ]
        );
      });
    });

    function hexString2Buffer2HexStringSpanId(hexString) {
      const buffer = unsignedHexStringToBuffer(hexString);
      const traceContextBuffer = Buffer.concat([allZeroesBuffer(), allZeroesBuffer(), buffer], 24);
      return readTraceContextFromBuffer(traceContextBuffer).s;
    }

    function hexString2Buffer2HexStringTraceId64(hexString) {
      const buffer = unsignedHexStringToBuffer(hexString);
      const traceContextBuffer = Buffer.concat([allZeroesBuffer(), buffer, allZeroesBuffer()], 24);
      return readTraceContextFromBuffer(traceContextBuffer).t;
    }

    function hexString2Buffer2HexStringTraceId128(hexString) {
      const buffer = unsignedHexStringToBuffer(hexString);
      const traceContextBuffer = Buffer.concat([buffer, allZeroesBuffer(), allZeroesBuffer()], 24);
      return readTraceContextFromBuffer(traceContextBuffer).t;
    }

    function verifyBuffer2HexStrings2Buffer(array) {
      const bufferIn = Buffer.from(array);
      const bufferOut = buffer2HexStrings2Buffer(bufferIn);
      verifyBuffers(bufferOut, bufferIn);
    }

    function buffer2HexStrings2Buffer(buffer) {
      const traceContext = readTraceContextFromBuffer(buffer);
      return unsignedHexStringsToBuffer(traceContext.t, traceContext.s);
    }

    function verifyBuffers(actual, expected) {
      if (!Buffer.isBuffer(actual)) {
        fail(`not a buffer - type: ${typeof actual}, value:\n "${util.inspect(actual)}`);
      }
      if (expected.length !== actual.length) {
        fail(`length mismatch,\nexpected "${util.inspect(expected)}"\nactual   "${util.inspect(actual)}"`);
      }
      for (let i = 0; i < expected.length; i++) {
        if (expected.readInt8(i) !== actual.readInt8(i)) {
          fail(`mismatch at index ${i},\nexpected ${util.inspect(expected)}\nactual   ${util.inspect(actual)}`);
        }
      }
    }

    function allZeroesBuffer() {
      return Buffer.from([0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
    }
  });

  describe('sanitizeConnectionStr', () => {
    it('should redact password at the start of the connection string', () => {
      expect(
        sanitizeConnectionStr(
          'PWD=123456;DATABASE=MY_DATABASE;HOSTNAME=localhost;PORT=50000;PROTOCOL=TCPIP;UID=my_user'
        )
      ).to.equal('PWD=<redacted>;DATABASE=MY_DATABASE;HOSTNAME=localhost;PORT=50000;PROTOCOL=TCPIP;UID=my_user');
    });

    it('should redact password in the middle of the connection string', () => {
      expect(
        sanitizeConnectionStr(
          'DATABASE=MY_DATABASE;HOSTNAME=localhost;PORT=50000;PWD=123456;PROTOCOL=TCPIP;UID=my_user'
        )
      ).to.equal('DATABASE=MY_DATABASE;HOSTNAME=localhost;PORT=50000;PWD=<redacted>;PROTOCOL=TCPIP;UID=my_user');
    });

    it('should redact password with whitespaces', () => {
      expect(
        sanitizeConnectionStr(
          'DATABASE=MY_DATABASE;HOSTNAME=localhost;PORT=50000; \t PWD \n =  \r123456 ;PROTOCOL=TCPIP;UID=my_user'
        )
      ).to.equal('DATABASE=MY_DATABASE;HOSTNAME=localhost;PORT=50000; \t PWD=<redacted>;PROTOCOL=TCPIP;UID=my_user');
    });

    it('should redact password at the end of the connection string', () => {
      expect(
        sanitizeConnectionStr(
          'DATABASE=MY_DATABASE;HOSTNAME=localhost;PORT=50000;PROTOCOL=TCPIP;UID=my_user;PWD=123456'
        )
      ).to.equal('DATABASE=MY_DATABASE;HOSTNAME=localhost;PORT=50000;PROTOCOL=TCPIP;UID=my_user;PWD=<redacted>');
    });
  });

  describe('findCallback', () => {
    it('finds the last function and ignores class constructors', () => {
      class C {}
      function a() {}
      function b() {}
      const args = [1, C, a, b];
      const res = findCallback(args);
      expect(res.originalCallback).to.equal(b);
      expect(res.callbackIndex).to.equal(3);
    });

    it('picks the previous function when the last argument is a class', () => {
      class C {}
      function a() {}
      const args = [a, C];
      const res = findCallback(args);
      expect(res.originalCallback).to.equal(a);
      expect(res.callbackIndex).to.equal(0);
    });

    it('returns undefined and -1 when no function is present', () => {
      const args = [1, 'x', {}];
      const res = findCallback(args);
      expect(res.originalCallback).to.equal(undefined);
      expect(res.callbackIndex).to.equal(-1);
    });

    it('accepts arrow functions as callbacks', () => {
      const arrow = () => {};
      const args = [null, arrow];
      const res = findCallback(args);
      expect(res.originalCallback).to.equal(arrow);
      expect(res.callbackIndex).to.equal(1);
    });
  });

  describe('setErrorDetails', () => {
    before(() => {
      tracingUtil.init({
        logger: createFakeLogger(),
        tracing: {
          stackTraceLength: 10,
          http: {
            exit: {
              classifyAll4xxAsErrors: false,
              classifyAsErrors: []
            }
          }
        }
      });
    });

    it('should handle Error objects with message and stack', () => {
      const span = {
        data: {
          nats: {}
        }
      };
      const error = new Error('Test error message');
      setErrorDetails(span, error, 'nats');

      expect(span.data.nats.error).to.match(/Error: Test error message/);
      expect(span.stack).to.be.an('array');
      expect(span.stack.length).to.be.greaterThan(0);
      expect(span.stack[0]).to.have.property('m');
      expect(span.stack[0]).to.have.property('c');
      expect(span.stack[0]).to.have.property('n');
    });

    it('should handle error objects with only a message property', () => {
      const span = {
        data: {
          mysql: {}
        }
      };
      const error = { message: 'Database connection failed', stack: 'some test' };
      setErrorDetails(span, error, 'mysql');

      expect(span.data.mysql.error).to.equal('Error: Database connection failed');
      expect(span.stack).to.be.an('array');
    });

    it('should handle error objects with code property', () => {
      const span = {
        data: {
          http: {}
        }
      };
      const error = { code: 'ECONNREFUSED', stack: 'test stack' };
      setErrorDetails(span, error, 'http');

      expect(span.data.http.error).to.equal('ECONNREFUSED');
      expect(span.stack).to.be.an('array');
    });

    it('should not overwrite existing error property', () => {
      const span = {
        data: {
          nats: {
            error: 'Existing error'
          }
        }
      };
      const error = 'New error';
      setErrorDetails(span, error, 'nats');

      expect(span.data.nats.error).to.equal('Existing error');
    });

    it('should handle null or undefined errors gracefully', () => {
      const span = {
        data: {
          nats: {}
        }
      };
      setErrorDetails(span, null, 'nats');
      expect(span.data.nats.error).to.be.undefined;

      setErrorDetails(span, undefined, 'nats');
      expect(span.data.nats.error).to.be.undefined;
    });

    it('should truncate long error messages to 200 characters', () => {
      const span = {
        data: {
          nats: {}
        }
      };
      const longError = 'a'.repeat(300);
      setErrorDetails(span, longError, 'nats');

      expect(span.data.nats.error).to.have.lengthOf(200);
      // The prefix `Error: ` (length 7) is excluded from the trimming logic.
      expect(span.data.nats.error).to.equal(`Error: ${'a'.repeat(193)}`);
    });

    it('should parse stack traces into structured format', () => {
      const span = {
        data: {
          nats: {}
        }
      };
      const error = new Error('Test');
      error.stack = `Error: Test\n${'at someFunction (file.js:10:5)\n'.repeat(10)}`;
      setErrorDetails(span, error, 'nats');

      expect(span.stack).to.be.an('array');
      expect(span.stack.length).to.equal(10);
      expect(span.stack[0]).to.have.property('m', 'someFunction');
      expect(span.stack[0]).to.have.property('c', 'file.js');
      expect(span.stack[0]).to.have.property('n', 10);
    });

    it('should respect default stackTraceLength limit', () => {
      const testSpan = {
        data: {
          nats: {}
        }
      };
      const testError = new Error('Test');
      testError.stack = `Error: Test\n${'at someFunction (file.js:10:5)\n'.repeat(20)}`;
      setErrorDetails(testSpan, testError, 'nats');

      expect(testSpan.stack).to.be.an('array');

      // Should be limited to the configured stackTraceLength (default 10)
      expect(testSpan.stack.length).to.equal(10);
      expect(testSpan.stack[0]).to.have.property('m', 'someFunction');
      expect(testSpan.stack[0]).to.have.property('c', 'file.js');
      expect(testSpan.stack[0]).to.have.property('n', 10);
    });

    it('should handle error objects with details property (gRPC errors)', () => {
      const span = {
        data: {
          rpc: {}
        }
      };
      const error = { details: 'UNAVAILABLE: Connection refused' };
      setErrorDetails(span, error, 'rpc');

      expect(span.data.rpc.error).to.contain('UNAVAILABLE: Connection refused');
    });

    it('should prioritize details over message for gRPC errors', () => {
      const span = {
        data: {
          rpc: {}
        }
      };
      const error = {
        message: 'Generic error message',
        details: 'UNAVAILABLE: Connection refused'
      };
      setErrorDetails(span, error, 'rpc');

      expect(span.data.rpc.error).to.contain('UNAVAILABLE: Connection refused');
    });

    describe('SDK spans with nested error paths', () => {
      it('should not overwrite existing SDK error', () => {
        const span = {
          data: {
            sdk: {
              custom: {
                tags: {
                  message: 'Existing SDK error'
                }
              }
            }
          }
        };
        const error = 'New SDK error';
        setErrorDetails(span, error, ['sdk', 'custom', 'tags', 'message']);

        expect(span.data.sdk.custom.tags.message).to.equal('Existing SDK error');
      });

      it('should truncate SDK error messages to 200 characters', () => {
        const span = {
          data: {}
        };
        const longError = 'b'.repeat(600);
        setErrorDetails(span, longError, ['sdk', 'custom', 'tags', 'message']);

        expect(span.data.sdk.custom.tags.message).to.have.lengthOf(200);
        expect(span.data.sdk.custom.tags.message).to.equal(`Error: ${'b'.repeat(193)}`);
      });

      it('should create nested structure if it does not exist', () => {
        const span = {
          data: {}
        };
        const error = 'Test error';
        setErrorDetails(span, error, ['sdk', 'custom', 'tags', 'error']);

        expect(span.data.sdk).to.be.an('object');
        expect(span.data.sdk.custom).to.be.an('object');
        expect(span.data.sdk.custom.tags).to.be.an('object');
        expect(span.data.sdk.custom.tags.error).to.equal('Error: Test error');
      });

      it('should handle different nested paths', () => {
        const span = {
          data: {}
        };
        const error = 'Custom path error';
        setErrorDetails(span, error, ['custom', 'nested', 'path', 'errorField']);

        expect(span.data.custom.nested.path.errorField).to.equal('Error: Custom path error');
      });

      it('should handle Error object with name and message for SDK spans', () => {
        const span = {
          data: {}
        };
        const error = new TypeError('Type mismatch');
        setErrorDetails(span, error, ['sdk', 'custom', 'tags', 'message']);

        expect(span.data.sdk.custom.tags.message).to.match(/TypeError: Type mismatch/);
        expect(span.stack).to.be.an('array');
        expect(span.stack.length).to.be.greaterThan(0);
      });

      it('should handle SDK error with dot-separated string path', () => {
        const span = {
          data: {}
        };
        const error = new Error('SDK error via string path');
        setErrorDetails(span, error, 'sdk.custom.tags.message');

        expect(span.data.sdk).to.exist;
        expect(span.data.sdk.custom).to.exist;
        expect(span.data.sdk.custom.tags).to.exist;
        expect(span.data.sdk.custom.tags.message).to.match(/Error: SDK error via string path/);
        expect(span.stack).to.be.an('array');
        expect(span.stack.length).to.be.greaterThan(0);
      });

      it('should handle both array and string paths equivalently', () => {
        const span1 = { data: {} };
        const span2 = { data: {} };
        const error = new Error('Test error');

        setErrorDetails(span1, error, ['sdk', 'custom', 'tags', 'message']);
        setErrorDetails(span2, error, 'sdk.custom.tags.message');

        expect(span1.data.sdk.custom.tags.message).to.equal(span2.data.sdk.custom.tags.message);
        expect(span1.data.sdk.custom.tags.message).to.match(/Error: Test error/);
      });
    });

    it('should handle errors when logger fails', () => {
      const span = {
        data: {
          test: {}
        }
      };
      setErrorDetails(span, { message: 'test' }, 'test');
      expect(span.data.test.error).to.match(/Error: test/);
    });

    it('should preserve existing stack if error has no stack', () => {
      const existingStack = [{ m: 'existing', c: 'file.js', n: 1 }];
      const span = {
        data: { test: {} },
        stack: existingStack
      };
      const error = { message: 'No stack error' };
      setErrorDetails(span, error, 'test');

      expect(span.stack).to.equal(existingStack);
    });

    it('should handle empty stack string', () => {
      const span = {
        data: { test: {} }
      };
      const error = { message: 'test', stack: '' };
      setErrorDetails(span, error, 'test');

      expect(span.stack).to.deep.equal([]);
    });

    describe('setErrorMessage with different error combinations', () => {
      it('should extract error message from Error cause', () => {
        const span = {
          data: { test: {} }
        };
        const cause = new Error('The remote HTTP server responded with a 500 status');
        const error = new Error('The message failed to send', { cause });

        setErrorDetails(span, error, 'test');

        expect(span.data.test.error).to.equal('Error: The remote HTTP server responded with a 500 status');
      });

      it('should use cause message when both message and cause exist', () => {
        const span = { data: { test: {} } };
        const cause = new Error('Cause error message');
        const error = new Error('Wrapper message', { cause });

        setErrorDetails(span, error, 'test');

        expect(span.data.test.error).to.equal('Error: Cause error message');
      });

      it('should use cause message when only cause exists', () => {
        const span = { data: { test: {} } };
        const cause = new Error('Only cause message');
        const error = { cause };

        setErrorDetails(span, error, 'test');

        expect(span.data.test.error).to.equal('Error: Only cause message');
      });

      it('should use message when only message exists', () => {
        const span = { data: { test: {} } };
        const error = { message: 'Only message present' };

        setErrorDetails(span, error, 'test');

        expect(span.data.test.error).to.equal('Error: Only message present');
      });

      it('should fall back to details, code, or default when neither cause nor message exist', () => {
        const span1 = { data: { test: {} } };
        const error1 = { details: 'Details present' };
        setErrorDetails(span1, error1, 'test');
        expect(span1.data.test.error).to.equal('Error: Details present');

        const span2 = { data: { test: {} } };
        const error2 = { code: 'ECONNRESET' };
        setErrorDetails(span2, error2, 'test');
        expect(span2.data.test.error).to.equal('ECONNRESET');

        const span3 = { data: { test: {} } };
        const error3 = {};
        setErrorDetails(span3, error3, 'test');
        expect(span3.data.test.error).to.equal('No error message found.');
      });
      it('should ignore cause when it is not an Error and use the error message', () => {
        const span = {
          data: { test: {} }
        };

        const cause = {};
        const error = new Error('The message failed to send', { cause });

        setErrorDetails(span, error, 'test');

        expect(span.data.test.error).to.equal('Error: The message failed to send');
      });

      it('should ignore string cause and use error message', () => {
        const span = {
          data: { test: {} }
        };

        const cause = 'remote server failed';
        const error = new Error('The message failed to send', { cause });

        setErrorDetails(span, error, 'test');

        expect(span.data.test.error).to.equal('Error: The message failed to send');
      });

      it('should ignore non-Error cause and use details when message is missing', () => {
        const span = { data: { test: {} } };

        const error = {
          details: 'Detailed error info',
          cause: 'not an error'
        };

        setErrorDetails(span, error, 'test');

        expect(span.data.test.error).to.equal('Error: Detailed error info');
      });

      it('should ignore numeric cause and use error message', () => {
        const span = {
          data: { test: {} }
        };

        const cause = 500;
        const error = new Error('The message failed to send', { cause });

        setErrorDetails(span, error, 'test');

        expect(span.data.test.error).to.equal('Error: The message failed to send');
      });

      it('should use cause stack when cause is an Error instance with stack', () => {
        const span = {
          data: { test: {} }
        };

        const rootCause = new Error('Root cause error');
        rootCause.stack =
          'Error: Root cause error\n' +
          '    at rootCauseFunction (/path/to/root.js:10:5)\n' +
          '    at deepFunction (/path/to/deep.js:20:10)';

        const wrappedError = new Error('Wrapped error', { cause: rootCause });
        wrappedError.stack =
          'Error: Wrapped error\n' +
          '    at wrapperFunction (/path/to/wrapper.js:5:3)\n' +
          '    at mainFunction (/path/to/main.js:15:7)';

        setErrorDetails(span, wrappedError, 'test');

        expect(span.data.test.error).to.equal('Error: Root cause error');
        expect(span.stack).to.be.an('array');
        expect(span.stack.length).to.be.greaterThan(0);
        expect(span.stack[0].c).to.include('root.js');
        expect(span.stack[0].m).to.equal('rootCauseFunction');
      });

      it('should fallback to main error stack when cause has no stack', () => {
        const span = {
          data: { test: {} }
        };

        const causeWithoutStack = new Error('Cause without stack');
        delete causeWithoutStack.stack;

        const wrappedError = new Error('Wrapped error', { cause: causeWithoutStack });
        wrappedError.stack =
          'Error: Wrapped error\n' +
          '    at mainErrorFunction (/path/to/main.js:10:5)\n' +
          '    at callerFunction (/path/to/caller.js:20:10)';

        setErrorDetails(span, wrappedError, 'test');

        expect(span.data.test.error).to.equal('Error: Cause without stack');
        expect(span.stack).to.be.an('array');
        expect(span.stack.length).to.be.greaterThan(0);
        expect(span.stack[0].c).to.include('main.js');
        expect(span.stack[0].m).to.equal('mainErrorFunction');
      });

      it('should use main error stack when cause is not an Error instance', () => {
        const span = {
          data: { test: {} }
        };

        const error = new Error('Main error', { cause: 'string cause' });

        setErrorDetails(span, error, 'test');

        expect(span.data.test.error).to.equal('Error: Main error');
        expect(span.stack).to.be.an('array');
        expect(span.stack.length).to.be.greaterThan(0);
      });

      it('should handle cause with empty stack string', () => {
        const span = {
          data: { test: {} }
        };

        const causeWithEmptyStack = new Error('Cause error');
        causeWithEmptyStack.stack = '';
        const wrappedError = new Error('Wrapped error', { cause: causeWithEmptyStack });

        setErrorDetails(span, wrappedError, 'test');

        expect(span.data.test.error).to.equal('Error: Cause error');
        expect(span.stack).to.be.an('array');
        expect(span.stack.length).to.be.greaterThan(0);
      });
    });

    describe('setErrorDetails with stackTraceMode filtering', () => {
      describe('with stackTraceMode = "none"', () => {
        before(() => {
          tracingUtil.init({
            logger: createFakeLogger(),
            tracing: {
              stackTraceLength: 10,
              stackTrace: 'none',
              http: {
                exit: {
                  classifyAll4xxAsErrors: false,
                  classifyAsErrors: []
                }
              }
            }
          });
        });

        it('should set error message but not generate stack trace when mode is "none"', () => {
          const span = {
            data: {
              http: {}
            },
            stack: []
          };
          const error = new Error('Test error');
          setErrorDetails(span, error, 'http');

          expect(span.data.http.error).to.match(/Error: Test error/);
          expect(span.stack).to.be.an('array');
          expect(span.stack.length).to.equal(0);
        });

        it('should not overwrite existing stack when mode is "none"', () => {
          const existingStack = [{ m: 'existing', c: 'file.js', n: 1 }];
          const span = {
            data: { test: {} },
            stack: existingStack
          };
          const error = new Error('New error');
          setErrorDetails(span, error, 'test');

          expect(span.data.test.error).to.match(/Error: New error/);
          expect(span.stack).to.equal(existingStack);
        });
      });

      describe('with stackTraceMode = "error"', () => {
        before(() => {
          tracingUtil.init({
            logger: createFakeLogger(),
            tracing: {
              stackTraceLength: 10,
              stackTrace: 'error',
              http: {
                exit: {
                  classifyAll4xxAsErrors: false,
                  classifyAsErrors: []
                }
              }
            }
          });
        });

        it('should generate stack trace from error when mode is "error"', () => {
          const span = {
            data: {
              mysql: {}
            }
          };
          const error = new Error('Database error');
          setErrorDetails(span, error, 'mysql');

          expect(span.data.mysql.error).to.match(/Error: Database error/);
          expect(span.stack).to.be.an('array');
          expect(span.stack.length).to.be.greaterThan(0);
          expect(span.stack[0]).to.have.property('m');
          expect(span.stack[0]).to.have.property('c');
          expect(span.stack[0]).to.have.property('n');
        });

        it('should respect stackTraceLength when mode is "error"', () => {
          const span = {
            data: {
              test: {}
            }
          };
          const error = new Error('Test');
          error.stack = `Error: Test\n${'at someFunction (file.js:10:5)\n'.repeat(20)}`;
          setErrorDetails(span, error, 'test');

          expect(span.stack).to.be.an('array');
          expect(span.stack.length).to.equal(10);
        });

        it('should set empty stack array when error has no stack property', () => {
          const span = {
            data: {
              test: {}
            }
          };
          const error = { message: 'No stack error' };
          setErrorDetails(span, error, 'test');

          expect(span.data.test.error).to.match(/Error: No stack error/);
          expect(span.stack).to.be.an('array');
          expect(span.stack.length).to.equal(0);
        });
      });

      describe('with stackTraceMode = "all"', () => {
        before(() => {
          tracingUtil.init({
            logger: createFakeLogger(),
            tracing: {
              stackTraceLength: 10,
              stackTrace: 'all',
              http: {
                exit: {
                  classifyAll4xxAsErrors: false,
                  classifyAsErrors: []
                }
              }
            }
          });
        });

        it('should generate stack trace from error when mode is "all"', () => {
          const span = {
            data: {
              nats: {}
            }
          };
          const error = new Error('NATS error');
          setErrorDetails(span, error, 'nats');

          expect(span.data.nats.error).to.match(/Error: NATS error/);
          expect(span.stack).to.be.an('array');
          expect(span.stack.length).to.be.greaterThan(0);
        });

        it('should handle SDK spans with nested paths when mode is "all"', () => {
          const span = {
            data: {}
          };
          const error = new Error('SDK error');
          setErrorDetails(span, error, 'sdk.custom.tags.message');

          expect(span.data.sdk.custom.tags.message).to.match(/Error: SDK error/);
          expect(span.stack).to.be.an('array');
          expect(span.stack.length).to.be.greaterThan(0);
        });
      });

      it('should handle error with name property but no message', () => {
        const span = {
          data: {
            test: {}
          }
        };
        const error = { name: 'CustomError', stack: 'test stack' };
        setErrorDetails(span, error, 'test');

        expect(span.data.test.error).to.equal('No error message found.');
      });

      it('should handle error with both name and details properties', () => {
        const span = {
          data: {
            grpc: {}
          }
        };
        const error = { name: 'GrpcError', details: 'Connection timeout', stack: 'test' };
        setErrorDetails(span, error, 'grpc');

        expect(span.data.grpc.error).to.equal('GrpcError: Connection timeout');
      });

      it('should handle nested path with single element array', () => {
        const span = {
          data: {}
        };
        const error = 'Single level error';
        setErrorDetails(span, error, ['error']);

        expect(span.data.error).to.equal('Error: Single level error');
      });

      it('should handle flat technology key without dot notation', () => {
        const span = {
          data: {
            redis: {}
          }
        };
        const error = { message: 'Redis connection failed', stack: 'test' };
        setErrorDetails(span, error, 'redis');

        expect(span.data.redis.error).to.equal('Error: Redis connection failed');
      });

      it('should handle error object with only code property and no stack', () => {
        const span = {
          data: {
            net: {}
          }
        };
        const error = { code: 'ETIMEDOUT' };
        setErrorDetails(span, error, 'net');

        expect(span.data.net.error).to.equal('ETIMEDOUT');
        expect(span.stack).to.deep.equal([]);
      });

      it('should handle deeply nested path with more than 4 levels', () => {
        const span = {
          data: {}
        };
        const error = 'Deep nested error';
        setErrorDetails(span, error, ['level1', 'level2', 'level3', 'level4', 'level5', 'error']);

        expect(span.data.level1.level2.level3.level4.level5.error).to.equal('Error: Deep nested error');
      });

      it('should handle error with empty string message', () => {
        const span = {
          data: {
            test: {}
          }
        };
        const error = { message: '', stack: 'test' };
        setErrorDetails(span, error, 'test');

        expect(span.data.test.error).to.equal('No error message found.');
      });

      it('should not create error property when technology path does not exist in span.data', () => {
        const span = {
          data: {}
        };
        const error = 'Test error';
        setErrorDetails(span, error, 'nonexistent');

        expect(span.data.nonexistent).to.be.undefined;
      });

      it('should handle mixed dot notation with existing partial structure', () => {
        const span = {
          data: {
            sdk: {
              custom: {}
            }
          }
        };
        const error = 'Partial structure error';
        setErrorDetails(span, error, 'sdk.custom.tags.message');

        expect(span.data.sdk.custom.tags.message).to.equal('Error: Partial structure error');
      });

      it('should handle error with stack property that parses to empty array', () => {
        const span = {
          data: {
            test: {}
          }
        };
        const error = { message: 'test', stack: 'Invalid stack format without proper lines' };
        setErrorDetails(span, error, 'test');

        expect(span.data.test.error).to.equal('Error: test');
        expect(span.stack).to.be.an('array');
      });

      it('should handle getStackTrace without reference function', () => {
        const stack = getStackTrace();

        expect(stack).to.be.an('array');
        expect(stack.length).to.be.greaterThan(0);
        expect(stack.length).to.be.at.most(10);
      });
    });
  });

  describe('getStackTrace', () => {
    // helper function for deep stackTrace
    function deepFunction11() {
      return getStackTrace(deepFunction11);
    }
    function deepFunction10() {
      return deepFunction11();
    }
    function deepFunction9() {
      return deepFunction10();
    }
    function deepFunction8() {
      return deepFunction9();
    }
    function deepFunction7() {
      return deepFunction8();
    }
    function deepFunction6() {
      return deepFunction7();
    }
    function deepFunction5() {
      return deepFunction6();
    }
    function deepFunction4() {
      return deepFunction5();
    }
    function deepFunction3() {
      return deepFunction4();
    }
    function deepFunction2() {
      return deepFunction3();
    }
    function deepFunction1() {
      return deepFunction2();
    }

    describe('with stackTraceMode = "all"', () => {
      before(() => {
        tracingUtil.init({
          logger: createFakeLogger(),
          tracing: {
            stackTraceLength: 10,
            stackTrace: 'all',
            http: {
              exit: {
                classifyAll4xxAsErrors: false,
                classifyAsErrors: []
              }
            }
          }
        });
      });

      it('should generate stack traces when mode is "all"', () => {
        const stack = deepFunction1();

        expect(stack).to.be.an('array');
        expect(stack.length).to.be.greaterThan(0);
        expect(stack.length).to.be.at.most(10);
      });

      it('should use configured stackTraceLength', () => {
        const stack = deepFunction1();

        expect(stack).to.be.an('array');
        expect(stack.length).to.be.at.most(10);
        expect(stack.length).to.be.greaterThan(0);
      });

      it('should handle drop parameter correctly', () => {
        function testFunc(drop) {
          return getStackTrace(testFunc, drop);
        }
        function caller1(drop) {
          return testFunc(drop);
        }
        function caller2(drop) {
          return caller1(drop);
        }
        function caller3(drop) {
          return caller2(drop);
        }

        const stackWithoutDrop = caller3(0);
        const stackWithDrop = caller3(5);

        expect(stackWithoutDrop).to.be.an('array');
        expect(stackWithDrop).to.be.an('array');
        expect(stackWithDrop.length).to.be.lessThan(stackWithoutDrop.length);
      });
    });

    describe('with stackTraceMode = "none"', () => {
      before(() => {
        tracingUtil.init({
          logger: createFakeLogger(),
          tracing: {
            stackTraceLength: 10,
            stackTrace: 'none',
            http: {
              exit: {
                classifyAll4xxAsErrors: false,
                classifyAsErrors: []
              }
            }
          }
        });
      });

      it('should not generate stack traces when mode is "none"', () => {
        function testFunc() {
          return getStackTrace(testFunc);
        }
        function caller1() {
          return testFunc();
        }
        function caller2() {
          return caller1();
        }

        const stack = caller2();

        expect(stack).to.be.an('array');
        expect(stack.length).to.equal(0);
      });

      it('should return empty array regardless of drop parameter', () => {
        function testFunc(drop) {
          return getStackTrace(testFunc, drop);
        }

        const stack = testFunc(0);

        expect(stack).to.be.an('array');
        expect(stack.length).to.equal(0);
      });
    });

    describe('with stackTraceMode = "error"', () => {
      before(() => {
        tracingUtil.init({
          logger: createFakeLogger(),
          tracing: {
            stackTraceLength: 10,
            stackTrace: 'error',
            http: {
              exit: {
                classifyAll4xxAsErrors: false,
                classifyAsErrors: []
              }
            }
          }
        });
      });

      it('should not generate stack traces when mode is "error"', () => {
        function testFunc() {
          return getStackTrace(testFunc);
        }
        function caller1() {
          return testFunc();
        }

        const stack = caller1();

        expect(stack).to.be.an('array');
        expect(stack.length).to.equal(0);
      });
    });
  });

  describe('generateRandomLongTraceId', () => {
    const { generateRandomLongTraceId } = require('../../src/tracing/tracingUtil');

    it('should generate 128-bit (32 character) trace IDs', () => {
      const id = generateRandomLongTraceId();
      expect(id).to.be.a('string');
      expect(id.length).to.equal(32);
      expect(id).to.match(/^[a-f0-9]{32}$/);
    });

    it('should generate unique IDs', () => {
      const ids = new Set();
      for (let i = 0; i < 1000; i++) {
        ids.add(generateRandomLongTraceId());
      }
      expect(ids.size).to.equal(1000);
    });
  });

  describe('shouldMarkAsError', () => {
    const { shouldMarkAsError } = tracingUtil;

    describe('default config (classifyAll4xxAsErrors=false, classifyAsErrors=[])', () => {
      const defaultConfig = { classifyAll4xxAsErrors: false, classifyAsErrors: [] };

      it('should return false for 404', () => {
        expect(shouldMarkAsError(404, defaultConfig)).to.equal(false);
      });

      it('should return false for 401', () => {
        expect(shouldMarkAsError(401, defaultConfig)).to.equal(false);
      });

      it('should return true for 500', () => {
        expect(shouldMarkAsError(500, defaultConfig)).to.equal(true);
      });

      it('should return true for 503', () => {
        expect(shouldMarkAsError(503, defaultConfig)).to.equal(true);
      });
    });

    describe('classifyAll4xxAsErrors=true, classifyAsErrors=[]', () => {
      before(() => {
        tracingUtil.init({
          logger: createFakeLogger(),
          tracing: {
            stackTraceLength: 10,
            http: {
              exit: {
                classifyAll4xxAsErrors: true,
                classifyAsErrors: []
              }
            }
          }
        });
      });
      it('should return true for 400', () => {
        expect(shouldMarkAsError(400)).to.equal(true);
      });

      it('should return true for 401', () => {
        expect(shouldMarkAsError(401)).to.equal(true);
      });

      it('should return true for 404', () => {
        expect(shouldMarkAsError(404)).to.equal(true);
      });

      it('should return true for 499', () => {
        expect(shouldMarkAsError(499)).to.equal(true);
      });

      it('should return true for 500', () => {
        expect(shouldMarkAsError(500)).to.equal(true);
      });
    });

    describe('classifyAsErrors=[401,403] takes precedence over classifyAll4xxAsErrors', () => {
      before(() => {
        tracingUtil.init({
          logger: createFakeLogger(),
          tracing: {
            stackTraceLength: 10,
            http: {
              exit: {
                classifyAll4xxAsErrors: true,
                classifyAsErrors: [401, 403]
              }
            }
          }
        });
      });

      it('should return true for 401 (in list)', () => {
        expect(shouldMarkAsError(401)).to.equal(true);
      });

      it('should return true for 403 (in list)', () => {
        expect(shouldMarkAsError(403)).to.equal(true);
      });

      it('should return false for 404 (not in list, even though classifyAll4xxAsErrors=true)', () => {
        expect(shouldMarkAsError(404)).to.equal(false);
      });

      it('should return false for 400 (not in list, even though classifyAll4xxAsErrors=true)', () => {
        expect(shouldMarkAsError(400)).to.equal(false);
      });

      it('should return true for 500', () => {
        expect(shouldMarkAsError(500)).to.equal(true);
      });
    });

    describe('non-error status codes', () => {
      before(() => {
        tracingUtil.init({
          logger: createFakeLogger(),
          tracing: {
            stackTraceLength: 10,
            http: {
              exit: {
                classifyAll4xxAsErrors: false,
                classifyAsErrors: []
              }
            }
          }
        });
      });

      it('should return false for 200', () => {
        expect(shouldMarkAsError(200)).to.equal(false);
      });

      it('should return false for 302', () => {
        expect(shouldMarkAsError(302)).to.equal(false);
      });

      it('should return false for 399', () => {
        expect(shouldMarkAsError(399)).to.equal(false);
      });
    });
  });

  describe('shouldCaptureLogSpan', () => {
    const { shouldCaptureLogSpan } = tracingUtil;

    describe('when captureLogLevel is OFF', () => {
      before(() => {
        tracingUtil.init({
          logger: createFakeLogger(),
          tracing: {
            stackTraceLength: 10,
            http: {
              exit: {
                classifyAll4xxAsErrors: false,
                classifyAsErrors: []
              }
            },
            captureLogLevel: 'off'
          }
        });
      });

      ['TRACE', 'DEBUG', 'INFO', 'WARN', 'error', 'fatal'].forEach(level => {
        it(`should return false for ${level}`, () => {
          expect(shouldCaptureLogSpan(level)).to.equal(false);
        });
      });
    });

    describe('when captureLogLevel is INFO', () => {
      before(() => {
        tracingUtil.init({
          logger: createFakeLogger(),
          tracing: {
            stackTraceLength: 10,
            http: {
              exit: {
                classifyAll4xxAsErrors: false,
                classifyAsErrors: []
              }
            },
            captureLogLevel: 'info'
          }
        });
      });

      it('should return false for TRACE', () => {
        expect(shouldCaptureLogSpan('TRACE')).to.equal(false);
      });

      it('should return false for DEBUG', () => {
        expect(shouldCaptureLogSpan('DEBUG')).to.equal(false);
      });

      it('should return true for INFO', () => {
        expect(shouldCaptureLogSpan('INFO')).to.equal(true);
      });

      it('should return true for WARN', () => {
        expect(shouldCaptureLogSpan('WARN')).to.equal(true);
      });

      it('should return true for error', () => {
        expect(shouldCaptureLogSpan('error')).to.equal(true);
      });

      it('should return true for fatal', () => {
        expect(shouldCaptureLogSpan('fatal')).to.equal(true);
      });

      it('should be case-insensitive', () => {
        expect(shouldCaptureLogSpan('info')).to.equal(true);
        expect(shouldCaptureLogSpan('Warn')).to.equal(true);
        expect(shouldCaptureLogSpan('error')).to.equal(true);
      });

      it('should return false for an unknown log level', () => {
        expect(shouldCaptureLogSpan('INVALID')).to.equal(false);
      });

      it('should return false for undefined without throwing', () => {
        expect(shouldCaptureLogSpan(undefined)).to.equal(false);
      });

      it('should return false for null without throwing', () => {
        expect(shouldCaptureLogSpan(null)).to.equal(false);
      });

      it('should return false for a numeric level without throwing', () => {
        expect(shouldCaptureLogSpan(42)).to.equal(false);
      });
    });

    describe('when captureLogLevel is WARN(default)', () => {
      before(() => {
        tracingUtil.init({
          logger: createFakeLogger(),
          tracing: {
            stackTraceLength: 10,
            http: {
              exit: {
                classifyAll4xxAsErrors: false,
                classifyAsErrors: []
              }
            },
            captureLogLevel: 'warn'
          }
        });
      });

      it('should return false for TRACE', () => {
        expect(shouldCaptureLogSpan('TRACE')).to.equal(false);
      });

      it('should return false for DEBUG', () => {
        expect(shouldCaptureLogSpan('DEBUG')).to.equal(false);
      });

      it('should return false for INFO', () => {
        expect(shouldCaptureLogSpan('INFO')).to.equal(false);
      });

      it('should return true for WARN', () => {
        expect(shouldCaptureLogSpan('WARN')).to.equal(true);
      });

      it('should return true for error', () => {
        expect(shouldCaptureLogSpan('error')).to.equal(true);
      });

      it('should return true for fatal', () => {
        expect(shouldCaptureLogSpan('fatal')).to.equal(true);
      });
    });
  });

  describe('isLogLevelAnError', () => {
    const { isLogLevelAnError } = tracingUtil;
    before(() => {
      tracingUtil.init({
        logger: createFakeLogger(),
        tracing: {
          stackTraceLength: 10,
          http: {
            exit: {
              classifyAll4xxAsErrors: false,
              classifyAsErrors: []
            }
          },
          captureLogLevel: 'warn'
        }
      });
    });

    it('should return true for ERROR and FATAL log levels', () => {
      expect(isLogLevelAnError(LOG_LEVEL.ERROR)).to.be.true;
      expect(isLogLevelAnError(LOG_LEVEL.FATAL)).to.be.true;
    });

    it('should return false for non-error log levels', () => {
      expect(isLogLevelAnError(LOG_LEVEL.TRACE)).to.be.false;
      expect(isLogLevelAnError(LOG_LEVEL.DEBUG)).to.be.false;
      expect(isLogLevelAnError(LOG_LEVEL.INFO)).to.be.false;
      expect(isLogLevelAnError(LOG_LEVEL.WARN)).to.be.false;
    });
  });

  describe('isLogSpan', () => {
    const { isLogSpan } = tracingUtil;

    it('should return true for span with data.log property', () => {
      expect(isLogSpan({ t: '123', s: '456', data: { log: { message: 'test log message' } } })).to.be.true;
    });

    it('should return true for span with empty data.log object', () => {
      expect(isLogSpan({ t: '123', s: '456', data: { log: {} } })).to.be.true;
    });

    it('should return true for span with name starting with "log."', () => {
      expect(isLogSpan({ t: '123', s: '456', n: 'log.console' })).to.be.true;
      expect(isLogSpan({ t: '123', s: '456', n: 'log.winston' })).to.be.true;
      expect(isLogSpan({ t: '123', s: '456', n: 'log.' })).to.be.true;
    });

    it('should return false for non-log spans', () => {
      expect(isLogSpan({ t: '123', s: '456', n: 'node.http.server', data: { http: { method: 'GET' } } })).to.be.false;
      expect(isLogSpan({ t: '123', s: '456', n: 'postgres', data: { pg: { stmt: 'SELECT 1' } } })).to.be.false;
    });

    it('should return false for a missing span', () => {
      expect(isLogSpan(undefined)).to.be.false;
      expect(isLogSpan(null)).to.be.false;
    });
  });

  describe('captureBinds', () => {
    const baseConfig = {
      logger: createFakeLogger(),
      tracing: {
        http: { exit: { classifyAll4xxAsErrors: false, classifyAsErrors: [] } }
      }
    };

    it('should return null when dbBindVariables is disabled', () => {
      tracingUtil.init({
        ...baseConfig,
        tracing: { ...baseConfig.tracing, dbBindVariables: { disable: true, allowedColumns: ['name'] } }
      });
      const result = tracingUtil.captureBinds({ sql: 'SELECT * FROM users WHERE name = $1', rawValues: ['alice'] });
      expect(result).to.equal(null);
    });

    it('should return null when dbBindVariables is undefined or has empty allowedColumns', () => {
      tracingUtil.init({
        ...baseConfig,
        tracing: { ...baseConfig.tracing, dbBindVariables: { disable: false, allowedColumns: [] } }
      });
      const result = tracingUtil.captureBinds({ sql: 'SELECT * FROM users WHERE name = $1', rawValues: ['alice'] });
      expect(result).to.equal(null);
    });

    it('should capture binds when dbBindVariables is enabled', () => {
      tracingUtil.init({
        ...baseConfig,
        tracing: { ...baseConfig.tracing, dbBindVariables: { disable: false, allowedColumns: ['name'] } }
      });
      const result = tracingUtil.captureBinds({ sql: 'SELECT * FROM users WHERE name = $1', rawValues: ['alice'] });
      expect(result).to.deep.equal([{ name: 'name', value: 'alice' }]);
    });
  });

  describe('isServerTimingDisabled', () => {
    const baseConfig = {
      logger: createFakeLogger(),
      tracing: {
        stackTraceLength: 10,
        http: { exit: { classifyAll4xxAsErrors: false, classifyAsErrors: [] } },
        captureLogLevel: 'warn',
        dbBindVariables: { disable: false, allowedColumns: [] }
      }
    };

    afterEach(() => {
      tracingUtil.init({ ...baseConfig, tracing: { ...baseConfig.tracing } });
    });

    it('should return false by default when disableServerTiming is not set', () => {
      tracingUtil.init(baseConfig);
      expect(tracingUtil.isServerTimingDisabled()).to.be.false;
    });

    it('should return true after init with disableServerTiming: true', () => {
      tracingUtil.init({ ...baseConfig, tracing: { ...baseConfig.tracing, disableServerTiming: true } });
      expect(tracingUtil.isServerTimingDisabled()).to.be.true;
    });

    it('should return false after init with disableServerTiming: false', () => {
      tracingUtil.init({ ...baseConfig, tracing: { ...baseConfig.tracing, disableServerTiming: false } });
      expect(tracingUtil.isServerTimingDisabled()).to.be.false;
    });

    it('should reflect updated value after activate with disableServerTiming: true', () => {
      tracingUtil.init(baseConfig);
      expect(tracingUtil.isServerTimingDisabled()).to.be.false;
      tracingUtil.activate({ ...baseConfig, tracing: { ...baseConfig.tracing, disableServerTiming: true } });
      expect(tracingUtil.isServerTimingDisabled()).to.be.true;
    });

    it('should reflect updated value after activate with disableServerTiming: false', () => {
      tracingUtil.init({ ...baseConfig, tracing: { ...baseConfig.tracing, disableServerTiming: true } });
      expect(tracingUtil.isServerTimingDisabled()).to.be.true;
      tracingUtil.activate({ ...baseConfig, tracing: { ...baseConfig.tracing, disableServerTiming: false } });
      expect(tracingUtil.isServerTimingDisabled()).to.be.false;
    });

    it('should treat undefined disableServerTiming as false', () => {
      tracingUtil.init({ ...baseConfig, tracing: { ...baseConfig.tracing, disableServerTiming: undefined } });
      expect(tracingUtil.isServerTimingDisabled()).to.be.false;
    });
  });
});
