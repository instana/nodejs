/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

module.exports = {
  extends: '../../.eslintrc.tests.js',
  // see https://github.com/eslint/eslint/issues/13385#issuecomment-641252879
  root: true,
  rules: {
    // The benchmark phases have to run one after another.
    'no-await-in-loop': 'off',
    'no-restricted-syntax': 'off'
  }
};
