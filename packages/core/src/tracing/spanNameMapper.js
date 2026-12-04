/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

// Central mapping of span names (span.n). This module must not require any other module, so that it can be used
// anywhere (e.g. in cls.js and in the instrumentations) without introducing circular dependencies.
exports.HTTP_SERVER_SPAN_NAME = 'node.http.server';
exports.HTTP_CLIENT_SPAN_NAME = 'node.http.client';
