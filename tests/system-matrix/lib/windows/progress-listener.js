/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

/**
 * Receives the progress messages of lib/windows/setup.ps1 while Windows is installed and prints them. Listens on
 * 127.0.0.1 only (the guest reaches it as 10.0.2.2) and only accepts requests that carry the one-time token.
 *
 *   node progress-listener.js <port> <token>
 */

const http = require('http');

const [port, token] = process.argv.slice(2);

http
  .createServer((req, res) => {
    if (req.method !== 'POST' || req.url !== `/${token}`) {
      res.writeHead(404).end();
      return;
    }
    let body = '';
    req.on('data', chunk => {
      if (body.length < 4096) body += chunk;
    });
    req.on('end', () => {
      console.log(`Windows VM: guest: ${body.replace(/[^\x20-\x7e]/g, '?').trim()}`);
      res.writeHead(204).end();
    });
  })
  .listen(Number(port), '127.0.0.1');
