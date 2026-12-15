#!/usr/bin/env bash
# (c) Copyright IBM Corp. 2026
#
# Fetches a pull request from a fork, pushes it to a temporary branch in the main repo,
# and triggers the contribution SPS pipelines against it (same as manual, but with the
# security checks enabled, see .sps/contribution/).
#
# Usage:
#   .sps/scripts/run-contribution-pr.sh <pr-number> [run-pipeline-options]
#
# Examples:
#   .sps/scripts/run-contribution-pr.sh 1234
#   .sps/scripts/run-contribution-pr.sh 1234 --node-version 20
#   .sps/scripts/run-contribution-pr.sh 1234 --trigger collector-currencies-async --node-version 22,24
#

set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <pr-number> [run-pipeline-options]"
  echo ""
  echo "Options forwarded to run-pipeline.sh:"
  echo "  --node-version  Node.js version to use (e.g. 18, 20, 22, 24, 26)"
  echo "  --trigger       Trigger name suffix (e.g. \"collector-currencies-async\")"
  echo "  --esm           Set to \"true\" to run tests with RUN_ESM=true"
  echo "  --dry-run       Print the API payload without making any calls or Git changes"
  echo ""
  echo "Example:"
  echo "  $0 1234 --node-version 20"
  exit 1
fi

PR_NUMBER="$1"
shift

# Validate that PR_NUMBER is indeed an integer
if ! [[ "$PR_NUMBER" =~ ^[0-9]+$ ]]; then
  echo "ERROR: First argument must be a valid PR number (integer)."
  exit 1
fi

TEMP_BRANCH="sps-test-pr-${PR_NUMBER}"

# Check if inside Git worktree
if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "ERROR: Not inside a Git repository."
  exit 1
fi

# Check if origin remote exists
if ! git remote | grep -q "^origin$"; then
  echo "ERROR: Git remote 'origin' not found."
  exit 1
fi

# Detect dry-run
DRY_RUN=false
for arg in "$@"; do
  if [[ "$arg" == "--dry-run" ]]; then
    DRY_RUN=true
    break
  fi
done

if [[ "$DRY_RUN" == "true" ]]; then
  echo "[DRY RUN] Would fetch PR #${PR_NUMBER} head ref to local branch ${TEMP_BRANCH}:"
  echo "  git fetch origin pull/${PR_NUMBER}/head:${TEMP_BRANCH} --force"
  echo ""
  echo "[DRY RUN] Would push local branch ${TEMP_BRANCH} to origin:"
  echo "  git push origin ${TEMP_BRANCH} --force"
  echo ""
  echo "[DRY RUN] Would trigger run-pipeline.sh with options:"
  echo "  .sps/scripts/run-pipeline.sh --contribution --branch ${TEMP_BRANCH} $@"
  exit 0
fi

# Helper function for y/N prompt. Returns 0 (true) for yes, 1 (false) for no.
confirm_step() {
  local prompt_msg="$1"
  local response
  echo ""
  read -r -p "$prompt_msg [y/N]: " response
  if [[ "$response" =~ ^[yYjJ](es|a)?$ ]]; then
    return 0
  else
    return 1
  fi
}

# 1. Fetch the pull request branch into a local temporary branch
if confirm_step "Do you want to fetch PR #${PR_NUMBER} from GitHub (local branch '${TEMP_BRANCH}')?"; then
  echo "Fetching Pull Request #${PR_NUMBER} head ref..."
  if ! git fetch origin "pull/${PR_NUMBER}/head:${TEMP_BRANCH}" --force; then
    echo "ERROR: Failed to fetch PR #${PR_NUMBER} from origin."
    exit 1
  fi
else
  echo "Skipped: Fetching PR #${PR_NUMBER}."
fi

# 2. Push the temporary branch to origin
if confirm_step "Do you want to push local branch '${TEMP_BRANCH}' to origin (main repository)?"; then
  echo "Pushing branch ${TEMP_BRANCH} to origin..."
  if ! git push origin "${TEMP_BRANCH}" --force; then
    echo "ERROR: Failed to push branch ${TEMP_BRANCH} to origin."
    # Clean up the local branch before exiting
    git branch -D "${TEMP_BRANCH}" >/dev/null 2>&1 || true
    exit 1
  fi
else
  echo "Skipped: Pushing branch '${TEMP_BRANCH}' to origin."
fi

# 3. Call the pipeline trigger script
if confirm_step "Do you want to trigger the SPS pipeline now for branch '${TEMP_BRANCH}'?"; then
  SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  RUN_PIPELINE="${SCRIPT_DIR}/run-pipeline.sh"

  echo "Triggering SPS pipeline..."
  if ! "${RUN_PIPELINE}" --contribution --branch "${TEMP_BRANCH}" "$@"; then
    echo "ERROR: Failed to trigger SPS pipeline."
    exit 1
  fi

  # 4. Success summary and cleanup instructions
  echo ""
  echo "=========================================================="
  echo "SPS pipeline successfully triggered for PR #${PR_NUMBER}!"
  echo "=========================================================="
  echo "Keep the temporary branch '${TEMP_BRANCH}' on origin until the run completes."
  echo "Once the run is finished, you can clean up the branch by running:"
  echo ""
  echo "  git push origin --delete ${TEMP_BRANCH}"
  echo "  git branch -D ${TEMP_BRANCH}"
  echo "=========================================================="
else
  echo "Skipped: Triggering SPS pipeline."
fi
