/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const { expect } = require('chai');
const util = require('../../../../src/otlpTransformer/traces/mappers/util');

describe('otlpTransformer/traces/mappers/util', () => {
  describe('toUpperCase', () => {
    it('should upper case strings', () => {
      expect(util.toUpperCase('get')).to.equal('GET');
    });

    it('should return an empty string for non-strings', () => {
      expect(util.toUpperCase(undefined)).to.equal('');
      expect(util.toUpperCase(1)).to.equal('');
    });
  });

  describe('firstDefined', () => {
    it('should return the first non-null array entry', () => {
      expect(util.firstDefined([null, undefined, 'a', 'b'])).to.equal('a');
    });

    it('should return a non-array value as is', () => {
      expect(util.firstDefined('x')).to.equal('x');
      expect(util.firstDefined(0)).to.equal(0);
    });

    it('should return undefined for a null or undefined non-array value', () => {
      expect(util.firstDefined(null)).to.equal(undefined);
      expect(util.firstDefined(undefined)).to.equal(undefined);
    });
  });

  describe('joinWith', () => {
    it('should join non-null values with a colon', () => {
      expect(util.joinWith(['a', null, 'b', undefined, 'c'])).to.equal('a:b:c');
    });
  });

  describe('combineFields', () => {
    it('should join the defined fields with a dot', () => {
      expect(util.combineFields({ a: 'x', b: null, c: 'z' }, ['a', 'b', 'c'])).to.equal('x.z');
    });

    it('should return an empty string for invalid input', () => {
      expect(util.combineFields(undefined, ['a'])).to.equal('');
      expect(util.combineFields({ a: 1 }, 'a')).to.equal('');
    });
  });

  describe('formatOTLPValue', () => {
    it('should map strings, ints, doubles and booleans', () => {
      expect(util.formatOTLPValue('a')).to.deep.equal({ stringValue: 'a' });
      expect(util.formatOTLPValue(1)).to.deep.equal({ intValue: 1 });
      expect(util.formatOTLPValue(1.5)).to.deep.equal({ doubleValue: 1.5 });
      expect(util.formatOTLPValue(true)).to.deep.equal({ boolValue: true });
    });

    it('should stringify objects and arrays', () => {
      expect(util.formatOTLPValue({ a: 1 })).to.deep.equal({ stringValue: '{"a":1}' });
      expect(util.formatOTLPValue([1, 2])).to.deep.equal({ stringValue: '[1,2]' });
    });

    it('should fall back to String() for null and undefined', () => {
      expect(util.formatOTLPValue(null)).to.deep.equal({ stringValue: 'null' });
      expect(util.formatOTLPValue(undefined)).to.deep.equal({ stringValue: 'undefined' });
    });
  });

  describe('extractHost / extractPort', () => {
    it('should parse host and port from a url with protocol', () => {
      expect(util.extractHost('http://example.com:8080/x')).to.equal('example.com');
      expect(util.extractPort('http://example.com:8080/x')).to.equal(8080);
    });

    it('should parse host and port without a protocol', () => {
      expect(util.extractHost('example.com:5432')).to.equal('example.com');
      expect(util.extractPort('example.com:5432')).to.equal(5432);
    });

    it('should accept URL instances', () => {
      expect(util.extractHost(new URL('https://example.com:9000'))).to.equal('example.com');
    });

    it('should return undefined port if none is given', () => {
      expect(util.extractPort('http://example.com')).to.equal(undefined);
    });

    it('should return undefined for empty or unparsable connections', () => {
      expect(util.extractHost('')).to.equal(undefined);
      expect(util.extractHost(undefined)).to.equal(undefined);
      expect(util.extractHost('http://')).to.equal(undefined);
    });
  });

  describe('getRPCMethod / getRPCMethodOriginal', () => {
    it('should keep recognised grpc methods', () => {
      expect(util.getRPCMethod('Service/Method', { flavor: 'grpc' })).to.equal('Service/Method');
      expect(util.getRPCMethodOriginal('Service/Method', { flavor: 'grpc' })).to.equal(undefined);
    });

    it('should map unrecognised grpc methods to _OTHER and keep the original', () => {
      const value = 'my.package.Service/Method';
      expect(util.getRPCMethod(value, { flavor: 'grpc' })).to.equal('_OTHER');
      expect(util.getRPCMethodOriginal(value, { flavor: 'grpc' })).to.equal(value);
    });

    it('should not touch non-grpc methods', () => {
      const value = 'my.package.Service/Method';
      expect(util.getRPCMethod(value, { flavor: 'http' })).to.equal(value);
      expect(util.getRPCMethod(value, undefined)).to.equal(value);
      expect(util.getRPCMethodOriginal(value, { flavor: 'http' })).to.equal(undefined);
      expect(util.getRPCMethodOriginal(value, undefined)).to.equal(undefined);
    });
  });

  describe('toBoolean', () => {
    it('should handle booleans, strings and other types', () => {
      expect(util.toBoolean(true)).to.equal(true);
      expect(util.toBoolean(false)).to.equal(false);
      expect(util.toBoolean('true')).to.equal(true);
      expect(util.toBoolean('false')).to.equal(false);
      expect(util.toBoolean(1)).to.equal(undefined);
      expect(util.toBoolean(undefined)).to.equal(undefined);
    });
  });

  describe('ARN helpers', () => {
    const arn = 'arn:aws:lambda:eu-west-1:123456789012:function:my-fn:1';

    it('should extract region and account id', () => {
      expect(util.getRegionFromArn(arn)).to.equal('eu-west-1');
      expect(util.getAccountIdFromArn(arn)).to.equal('123456789012');
    });

    it('should return undefined for non-string or too short ARNs', () => {
      expect(util.getRegionFromArn(undefined)).to.equal(undefined);
      expect(util.getAccountIdFromArn(42)).to.equal(undefined);
      expect(util.getRegionFromArn('arn:aws')).to.equal(undefined);
    });
  });

  describe('buildFullUrl', () => {
    it('should append params as a query string', () => {
      expect(util.buildFullUrl(['/path', 'a=1'])).to.equal('/path?a=1');
    });

    it('should return the endpoint without params', () => {
      expect(util.buildFullUrl(['/path'])).to.equal('/path');
    });

    it('should return undefined without an endpoint or array', () => {
      expect(util.buildFullUrl([undefined, 'a=1'])).to.equal(undefined);
      expect(util.buildFullUrl('nope')).to.equal(undefined);
    });
  });
});
