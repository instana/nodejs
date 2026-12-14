/*
 * (c) Copyright IBM Corp. 2022
 */

'use strict';

const { execSync } = require('child_process');

// Commands like npm install depend on the network and can fail sporadically (e.g. 404/ECONNRESET when the registry
// has hiccups), therefore we retry once.
const retries = 1;

exports.runCommandSync = function runCommandSync(cmd, cwd) {
  for (let attempt = 0; ; attempt++) {
    try {
      // eslint-disable-next-line no-console
      console.log(`Running ${cmd} in ${cwd}.`);
      const cmdOutput = execSync(cmd, { cwd });
      // eslint-disable-next-line no-console
      console.log(`Done with running ${cmd} in ${cwd}:\n${cmdOutput}`);
      return;
    } catch (err) {
      if (attempt >= retries) {
        throw err;
      }
      // eslint-disable-next-line no-console
      console.log(`Running ${cmd} in ${cwd} failed (attempt ${attempt + 1}/${retries + 1}), retrying: ${err.message}`);
      // synchronous sleep for 5 seconds before the next attempt
      execSync('sleep 5');
    }
  }
};
