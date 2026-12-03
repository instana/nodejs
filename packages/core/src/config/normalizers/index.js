/*
 * (c) Copyright IBM Corp. 2025
 */

'use strict';

const disable = require('./disable');
const ignoreEndpoints = require('./ignoreEndpoints');
const otlp = require('./otlp');
const sampling = require('./sampling');
const stackTrace = require('./stackTrace');

/**
 * @param {import('../../config').InstanaConfig} config
 */
exports.init = function init(config) {
  disable.init(config);
  ignoreEndpoints.init(config);
  sampling.init(config);
};

exports.disable = disable;
exports.ignoreEndpoints = ignoreEndpoints;
exports.otlp = otlp;
exports.sampling = sampling;
exports.stackTrace = stackTrace;
