/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const expect = require('chai').expect;
const spanThreshold = require('@_local/collector/src/util/spanThreshold');

describe('util/spanThreshold', () => {
  it('writes span.sm.th as a number with the exact digits', () => {
    // 2^55 + 1 cannot be represented as a JS number
    const serialized = JSON.stringify([{ n: 'x', sm: { s: 1, th: '36028797018963969', p: 4 } }]);
    expect(spanThreshold.numberifySerialized(serialized)).to.equal(
      '[{"n":"x","sm":{"s":1,"th":36028797018963969,"p":4}}]'
    );
  });

  it('converts span.sm.th of every span', () => {
    const sm = { s: 1, th: '54043195528445952', p: 14 };
    const serialized = JSON.stringify([{ sm }, { sm }]);
    expect(spanThreshold.numberifySerialized(serialized)).to.equal(
      '[{"sm":{"s":1,"th":54043195528445952,"p":14}},{"sm":{"s":1,"th":54043195528445952,"p":14}}]'
    );
  });

  it('does not touch payloads without span.sm', () => {
    const serialized = JSON.stringify([{ n: 'x', data: { a: '1' } }]);
    expect(spanThreshold.numberifySerialized(serialized)).to.equal(serialized);
  });

  it('does not touch string values that look like span.sm', () => {
    const serialized = JSON.stringify({ data: '"sm":{"s":1,"th":"5","p":4}' });
    expect(spanThreshold.numberifySerialized(serialized)).to.equal(serialized);
  });
});
