#!/usr/bin/env bash
#######################################
# (c) Copyright IBM Corp. 2026
#######################################
#
# Lists the commits that went into the codebase since the last FedRAMP-compliant version,
# up to the latest code on main (oldest first), limited to commits that touch PRODUCTION code.
#
# From  = tag v<version in .fedramp> (the last FedRAMP-compliant version), or $1
# To    = latest main: origin/main after a fetch (falls back to local main, then HEAD), or $2
# Range = v<from>..<to>
#
# Production code  = what ships in the published packages / images (see PRODUCTION_PATHS below):
#                    src, lib, ESM loaders, prebuilds, native addons, package manifests and the
#                    Lambda layer / Fargate / Cloud Run image sources.
#                    Not production: tests, example apps, Lambda test fixtures, CI (.sps, .github,
#                    .tekton), root tooling (bin/, root package.json, lock files), docs.
#                    A commit is listed if it touches at least one production path.
#
# Usage: list-commits.sh [from-fedramp-version] [to-ref]
# Output (JSON): { "from_fedramp_version", "to_ref", "to_commit", "to_release", "range", "scope": "production",
#                  "total_commits_in_range", "production_paths": [...],
#                  "commits": [{ "commit": "<sha>", "title": "<subject>" }, ...] }
#   to_release = nearest release tag reachable from to_commit (e.g. "v6.11.1"), the FedRAMP candidate version

set -e

cd "$(git rev-parse --show-toplevel)"

FROM="${1:-$(tr -d '[:space:]' < .fedramp)}"

if ! git rev-parse -q --verify "refs/tags/v$FROM" >/dev/null; then
  git fetch origin --tags --quiet 2>/dev/null || true
fi

if ! git rev-parse -q --verify "refs/tags/v$FROM" >/dev/null; then
  echo "{\"error\":\"tag v$FROM not found (version from .fedramp)\"}"
  exit 1
fi

if [ -n "$2" ]; then
  TO_REF="$2"
else
  git fetch origin main --quiet 2>/dev/null || true
  if git rev-parse -q --verify "refs/remotes/origin/main" >/dev/null; then
    TO_REF="origin/main"
  elif git rev-parse -q --verify "refs/heads/main" >/dev/null; then
    TO_REF="main"
  else
    TO_REF="HEAD"
  fi
fi

TO_COMMIT=$(git rev-parse --verify "$TO_REF^{commit}")
TO_RELEASE=$(git describe --tags --abbrev=0 --match 'v[0-9]*' "$TO_COMMIT" 2>/dev/null || true)
RANGE="v$FROM..$TO_COMMIT"

# Git pathspecs (glob magic: a single * never matches /).
PRODUCTION_PATHS=(
  ':(glob)packages/*/src/**'
  ':(glob)packages/*/lib/**'
  ':(glob)packages/*/esm-loader.mjs'
  ':(glob)packages/*/esm-register.mjs'
  ':(glob)packages/*/iitm-loader.mjs'
  ':(glob)packages/*/prebuilds/**'
  ':(glob)packages/*/addons/**'
  ':(glob)packages/*/binding.gyp'
  ':(glob)packages/*/package.json'
  ':(glob)packages/aws-lambda/layer/**'
  ':(glob)packages/aws-fargate/images/instana-aws-fargate/**'
  ':(glob)packages/google-cloud-run/images/instana-google-cloud-run/**'
  ':(exclude,glob)packages/*/test/**'
  ':(exclude,glob)packages/*/lambdas/**'
)

PATHS_TEXT=$(printf '%s\n' "${PRODUCTION_PATHS[@]}")

node -e '
const { execFileSync } = require("child_process");
const [from_fedramp_version, to_ref, to_commit, to_release, range, pathsText] = process.argv.slice(1);
const production_paths = pathsText.split("\n");
const git = args => execFileSync("git", args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
const commits = git(["log", "--reverse", "--format=%H%x09%s", range, "--", ...production_paths])
  .split("\n")
  .filter(Boolean)
  .map(line => {
    const [commit, ...title] = line.split("\t");
    return { commit, title: title.join("\t") };
  });
const total_commits_in_range = git(["rev-list", "--count", range]).trim() * 1;
console.log(JSON.stringify(
  {
    from_fedramp_version, to_ref, to_commit, to_release: to_release || null, range,
    scope: "production", total_commits_in_range, production_paths, commits
  }, null, 2));
' "$FROM" "$TO_REF" "$TO_COMMIT" "$TO_RELEASE" "$RANGE" "$PATHS_TEXT"
