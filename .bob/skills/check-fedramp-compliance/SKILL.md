---
name: check-fedramp-compliance
description: Use when the user wants to check FedRAMP compliance of the production code changes since the last FedRAMP-compliant version (the `.fedramp` file) up to the latest code on main, e.g. "check fedramp compliance", "check fedramp compliance for latest code", "which commits are not FedRAMP compliant", "audit commits before the FedRAMP release". Reviews production-code commits one by one against the current FedRAMP rules and outputs a JSON report with a verdict and the non-compliant or unsure commits.
---

# Check FedRAMP Compliance

Review every **production-code** commit from the last FedRAMP-compliant version (the version in `.fedramp`) up to the
**latest code on main**, one commit at a time, against the current FedRAMP rules. This finds features and fixes that
are NOT FedRAMP compliant **before** a new FedRAMP version is tagged. The report lists `unsure` /
`not_fedramp_compliant` commits as issues, plus a final verdict.

**Scope: production code only.** That is what ships to customers in the published `@instana/*` packages and images.
Tests, example apps, Lambda test fixtures, CI/CD (`.sps`, `.github`, `.tekton`), root tooling (`bin/`, root
`package.json`, lock files, `currencies.json`, `.cra`), and docs are out of scope: do not review them and do not
report issues on them.

## Step 1 — Resolve the commit range

Run the helper script. It reads the version in `.fedramp` (the last FedRAMP-compliant version, tag `v<version>`),
fetches `origin/main`, and keeps only commits that touch production paths:

```
.bob/skills/check-fedramp-compliance/list-commits.sh
```

Optional overrides: `list-commits.sh <from-fedramp-version> <to-ref>`. Do not use it to scan from an older version
unless the user asks.

It prints JSON: `from_fedramp_version`, `to_ref` (normally `origin/main`), `to_commit`, `to_release` (nearest release
tag, i.e. the version that would become the new FedRAMP version), `range` (`v<from>..<to_commit>`), `scope`
(`production`), `total_commits_in_range`, `production_paths` and `commits` (`[{ "commit", "title" }]`, oldest first,
only commits that touch production code). Tell the user the range and `to_release`. If it fails (e.g. tag missing),
tell the user and stop, or ask for an explicit range.

`.fedramp` is only bumped **after** the check, and only through Step 5 when the verdict is `Compliant`. Do not edit
it during the scan.

Production paths (defined in the script): `packages/*/src`, `packages/*/lib`, ESM loaders (`esm-loader.mjs`,
`esm-register.mjs`, `iitm-loader.mjs`), `prebuilds`, `addons`, `binding.gyp`, `packages/*/package.json`,
`packages/aws-lambda/layer`, and the `instana-aws-fargate` / `instana-google-cloud-run` image sources; excluding
`packages/*/test` and `packages/*/lambdas`. If the repo layout changes (check each `packages/*/package.json` `files`
field), update `PRODUCTION_PATHS` in the script.

## Step 2 — Load the current FedRAMP rules

The rules change over time (a new year/ruleset may be published, e.g. `/2027/`), so never rely on memory.

1. Start at `https://www.fedramp.gov/<year>/` (currently `https://www.fedramp.gov/2026/`). If a newer year exists
   on https://www.fedramp.gov, use the newest one.
2. Read the **Changelog** (`.../changelog/`) and the **Important Dates** page to know what is currently in force
   and which effective dates / grace periods apply to the commit dates being reviewed.
3. Fetch the rule pages relevant to a software library/agent shipped to cloud providers, at minimum
   `.../reference/cryptographic-module-use/` and `.../reference/vulnerability-detection-and-response/`
   (rule IDs `CMU-*`, `VDR-*`), and `.../reference/vulnerability-evaluation-and-reporting/` (`VER-*`).
   For machine-readable rules follow `.../sources/` and the "Latest Rules" page.
   Use `execute_command` with `curl -sL <url>` and strip HTML, since `read_file` cannot fetch URLs.
4. Note the rule version (e.g. `CR26.v33`) in your working notes and apply the rules in force today to every commit
   in the range.

## Step 3 — Review commit by commit

Iterate over `commits` in order. For **each** commit:

1. Look at the subject and `git show --stat --format='%H%n%an%n%ad%n%s%n%b' <sha> -- <production paths>`.
   Judge **only the production-path part** of the diff; ignore test/CI/tooling files that happen to be in the same
   commit.
2. If the subject/files can touch security-relevant areas, read the production diff. Typical areas:
   - Production dependency changes in `packages/*/package.json` (`dependencies` / `optionalDependencies`):
     downgrades, new dependencies, unmaintained/EOL packages, versions with known unresolved vulnerabilities (CVE
     references), pinned old versions. Ignore `devDependencies`.
   - Cryptography and TLS: new or changed algorithms, custom crypto, `crypto`/`tls`/`https` usage, disabled
     certificate validation (`rejectUnauthorized: false`), weak protocol/cipher versions, non-validated modules (CMU).
   - Secrets, credentials, tokens, logging or capturing of sensitive data (e.g. DB bind variables, headers, secrets
     matchers), network binding to `0.0.0.0`, plain-HTTP external endpoints.
   - Unsafe code execution (`eval`, `new Function`, shell exec with user input), prototype pollution, and other
     vulnerability classes fixed or introduced in production code (VDR).
   - Container/image sources shipped to customers (Lambda layer, Fargate, Cloud Run): root user, unpinned or
     non-trusted base images.
3. Classify the commit:
   - **compliant** — no FedRAMP-relevant concern. **Ignore it; do not output anything for it.**
   - **not_fedramp_compliant** — the diff clearly violates a current FedRAMP rule.
   - **unsure** — it may affect a FedRAMP rule but the diff alone cannot prove or disprove it (e.g. a dependency
     bump whose CVE status or crypto-module impact you cannot verify, or a crypto change of unclear scope).
4. Do not guess: when evidence is missing, use `unsure` and say what must be verified.

Still evaluate every listed commit, but triage cheaply: decide from the subject and `--stat` for obviously irrelevant
commits (typo fixes, comment-only or refactor-only changes), and spend diff reads on the rest. Use
`update_todo_list` to track progress by batches if needed. CI/CD or tooling changes outside the production paths are
never reported, even if they weaken security checks.

## Step 4 — Build and output the JSON report

1. Write only the findings to a temporary file (e.g. `/tmp/fedramp-issues.json`) with `write_file`, as an array with
   one object per non-compliant/unsure commit, in commit order (`[]` if none):

   ```json
   [
     {
       "commit": "<full sha>",
       "reason": "<concise explanation citing the rule ID, e.g. CMU-CSO-UVM, and the offending change>",
       "status": "not_fedramp_compliant"
     }
   ]
   ```

   - `status` is exactly `"unsure"` or `"not_fedramp_compliant"` — no other value.
   - Compliant commits are never listed as issues.

2. Merge it with the scanned commits using the script, which writes the report directly to a JSON file
   (never retype the commit list by hand):

   ```
   .bob/skills/check-fedramp-compliance/build-report.sh /tmp/fedramp-issues.json <rules-version> <rules-year>
   # e.g. build-report.sh /tmp/fedramp-issues.json CR26.v33 2026
   ```

   The report is written to `<repo-root>/fedramp-compliance-report.json`; pass a 4th argument to use another path.
   The script fails if a status is invalid or a commit is outside the reviewed range; fix the issues file and rerun.

3. The final report has this shape (`issues` first, the full scanned `commits` list last):

   ```json
   {
     "from_fedramp_version": "5.4.1",
     "scanned_until": { "ref": "origin/main", "commit": "<sha>", "release": "v6.11.1" },
     "fedramp_rules_version": "CR26.v33",
     "fedramp_rules_year": 2026,
     "range": "v5.4.1..<sha>",
     "scope": "production",
     "scanned_commits": 175,
     "excluded_non_production_commits": 1124,
     "verdict": "Compliant",
     "issues": [{ "commit": "<sha>", "reason": "...", "status": "unsure" }],
     "commits": [{ "commit": "<sha>", "title": "<commit title>" }]
   }
   ```

   `scanned_commits` is the number of production commits reviewed, `excluded_non_production_commits` is how many
   commits in the range were skipped as non-production, `issues` holds only the `unsure` / `not_fedramp_compliant`
   findings, and `commits` lists every scanned commit with its title.

   `verdict` is set by the script: `"Non compliant"` if at least one issue is `not_fedramp_compliant`, otherwise
   `"Compliant"` — `unsure` issues are considered compliant but must still be listed for follow-up.

4. Show the user the `issues` section and the `scanned_commits` count in the chat, and mention the report file path.
   Do not commit the report file.

## Step 5 — Bump `.fedramp` if the verdict is Compliant

- If `verdict` is `"Compliant"`, bump `.fedramp` to the release the scan ended at (`scanned_until.release`, e.g.
  `v6.11.1` becomes `6.11.1`; this is the latest release commit on main that was just checked):

  ```
  .bob/skills/check-fedramp-compliance/bump-fedramp-version.sh
  ```

  The script only edits `.fedramp` and refuses to run for any other verdict. Tell the user which version it was bumped
  from and to, and that the change is **not committed**: the user commits it on a branch and merges it to main, like
  https://github.com/instana/nodejs/pull/2453 (commit message `chore: bumped fedramp compliant version to <version>`).
- If `verdict` is `"Non compliant"`, do **not** bump `.fedramp`. List the `not_fedramp_compliant` commits and stop.
- `unsure` issues do not block the bump (they count as compliant), but list them so the user can follow up.
- Do not run `git commit` or `git push` unless the user asks.
