/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

const evaluator = require('./evaluator');

/**
 * @param {import('../../config').InstanaConfig} config
 */
exports.init = function init(config) {
  evaluator.init(config);
};

/**
 * @param {import('../../config').InstanaConfig} config
 */
exports.activate = function activate(config) {
  evaluator.activate(config);
};

exports.isDecisionSpan = evaluator.isDecisionSpan;
exports.evaluate = evaluator.evaluate;
