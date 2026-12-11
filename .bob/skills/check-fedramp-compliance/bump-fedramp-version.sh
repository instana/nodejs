#!/usr/bin/env bash
#######################################
# (c) Copyright IBM Corp. 2026
#######################################
#
# Bumps the FedRAMP-compliant version in .fedramp, but only if the compliance report says "Compliant".
#
# The new version is the release the scan ended at (report.scanned_until.release, e.g. "v6.11.1" -> "6.11.1"),
# i.e. the latest release on main that was just checked.
#
# Usage: bump-fedramp-version.sh [report.json]
#   report.json  optional, defaults to <repo-root>/fedramp-compliance-report.json
#
# Only edits .fedramp; it does not commit or push.

set -e

REPO_ROOT="$(git rev-parse --show-toplevel)"
REPORT="${1:-$REPO_ROOT/fedramp-compliance-report.json}"

if [ ! -f "$REPORT" ]; then
  echo "Report not found: $REPORT. Run build-report.sh first." >&2
  exit 1
fi

node -e '
const fs = require("fs");
const [reportFile, fedrampFile] = process.argv.slice(1);
const report = JSON.parse(fs.readFileSync(reportFile, "utf8"));

if (report.verdict !== "Compliant") {
  console.error(`Verdict is "${report.verdict}": .fedramp is NOT bumped.`);
  process.exit(2);
}

const release = report.scanned_until && report.scanned_until.release;
if (!release || !/^v\d+\.\d+\.\d+$/.test(release)) {
  console.error(`No release tag found for the scanned commit (${report.scanned_until && report.scanned_until.commit}): .fedramp is NOT bumped.`);
  process.exit(3);
}

const next = release.slice(1);
const current = fs.readFileSync(fedrampFile, "utf8").trim();
if (current === next) {
  console.log(`.fedramp already is ${next}, nothing to do.`);
  process.exit(0);
}

fs.writeFileSync(fedrampFile, next + "\n");
console.log(`.fedramp bumped: ${current} -> ${next} (scanned until ${report.scanned_until.commit})`);
' "$REPORT" "$REPO_ROOT/.fedramp"
