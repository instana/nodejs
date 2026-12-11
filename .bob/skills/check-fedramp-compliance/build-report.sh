#!/usr/bin/env bash
#######################################
# (c) Copyright IBM Corp. 2026
#######################################
#
# Builds the final FedRAMP compliance report by merging the issues found during the review
# with the full list of scanned commits (so commits never have to be retyped by hand),
# and writes it directly to a JSON file.
#
# The commit range is the one from list-commits.sh: last FedRAMP version (.fedramp) up to the latest main.
#
# Usage: build-report.sh <issues.json> <fedramp-rules-version> <fedramp-rules-year> [output.json]
#   issues.json            JSON array of { "commit", "reason", "status" } (status: "unsure" | "not_fedramp_compliant")
#   fedramp-rules-version  e.g. "CR26.v33"
#   fedramp-rules-year     year of the FedRAMP rules used, e.g. 2026 (https://www.fedramp.gov/<year>/)
#   output.json            optional, defaults to <repo-root>/fedramp-compliance-report.json
#
# Report layout: from_fedramp_version, scanned_until, rules version + year, range, scope, scanned_commits,
#                excluded_non_production_commits, verdict, issues, commits (last).
# Only production commits (see list-commits.sh) are scanned and listed.
# Verdict: "Non compliant" if any issue has status "not_fedramp_compliant", otherwise "Compliant"
#          ("unsure" issues are considered compliant).

set -e

if [ -z "$1" ] || [ -z "$2" ] || [ -z "$3" ]; then
  echo "Usage: $0 <issues.json> <fedramp-rules-version> <fedramp-rules-year> [output.json]" >&2
  echo "Example: $0 /tmp/fedramp-issues.json CR26.v33 2026" >&2
  exit 1
fi

DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(git rev-parse --show-toplevel)"
ISSUES_FILE="$1"
RULES_VERSION="$2"
RULES_YEAR="$3"
OUTPUT_FILE="${4:-$REPO_ROOT/fedramp-compliance-report.json}"

"$DIR/list-commits.sh" | node -e '
const fs = require("fs");
const [issuesFile, rulesVersion, rulesYear, outputFile] = process.argv.slice(1);
const range = JSON.parse(fs.readFileSync(0, "utf8"));
const issues = JSON.parse(fs.readFileSync(issuesFile, "utf8"));
const allowed = new Set(["unsure", "not_fedramp_compliant"]);
const known = new Set(range.commits.map(c => c.commit));

for (const issue of issues) {
  if (!allowed.has(issue.status)) throw new Error(`Invalid status "${issue.status}" for ${issue.commit}`);
  if (!known.has(issue.commit)) throw new Error(`Commit ${issue.commit} is not in range ${range.range}`);
}

const verdict = issues.some(i => i.status === "not_fedramp_compliant") ? "Non compliant" : "Compliant";

const report = {
  from_fedramp_version: range.from_fedramp_version,
  scanned_until: { ref: range.to_ref, commit: range.to_commit, release: range.to_release },
  fedramp_rules_version: rulesVersion,
  fedramp_rules_year: Number(rulesYear),
  range: range.range,
  scope: range.scope,
  scanned_commits: range.commits.length,
  excluded_non_production_commits: range.total_commits_in_range - range.commits.length,
  verdict,
  issues,
  commits: range.commits
};
fs.writeFileSync(outputFile, JSON.stringify(report, null, 2) + "\n");
console.log(`Report written to ${outputFile} (${report.scanned_commits} commits scanned, ${issues.length} issues, verdict: ${verdict})`);
' "$ISSUES_FILE" "$RULES_VERSION" "$RULES_YEAR" "$OUTPUT_FILE"
