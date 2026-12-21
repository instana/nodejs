#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

# Optional dependencies that contain native (C++) code. The zip must only contain pure JS dependencies for fedramp,
# so these are removed from package.json before packing and installing. All other optional dependencies (e.g. tar) are pure JS and kept.
# Keep this list in sync with the optionalDependencies of collector, core, and shared-metrics.
NATIVE_DEPS=("@instana/autoprofile" "event-loop-stats" "gcstats.js")

COLLECTOR_PKG_JSON="$REPO_ROOT/packages/collector/package.json"

if command -v node >/dev/null 2>&1 && [ -f "$COLLECTOR_PKG_JSON" ]; then
  COLLECTOR_VERSION=$(node -e "console.log(require(process.argv[1]).version)" "$COLLECTOR_PKG_JSON")
fi

TMPDIR=$(mktemp -d "/tmp/collector-preinstalled-XXXX")
echo "Using temp dir $TMPDIR"

# 1. Pack core
echo "Packing core..."
cd "$REPO_ROOT/packages/core"
npm pack --pack-destination="$TMPDIR" >/dev/null
mv "$TMPDIR"/instana-core-*.tgz "$TMPDIR/core.tgz"

# 2. Pack shared-metrics with native optionalDependencies stripped (@instana/core keeps its version range and is satisfied by the local core.tgz)
echo "Staging and packing shared-metrics..."
cd "$REPO_ROOT/packages/shared-metrics"
npm pack --pack-destination="$TMPDIR" >/dev/null
mkdir -p "$TMPDIR/shared-metrics-staging"
tar -xzf "$TMPDIR"/instana-shared-metrics-*.tgz -C "$TMPDIR/shared-metrics-staging"

TMPDIR_PATH="$TMPDIR" node - "${NATIVE_DEPS[@]}" <<'EOF'
const fs = require('fs');
const nativeDeps = new Set(process.argv.slice(2));
const pkgPath = `${process.env.TMPDIR_PATH}/shared-metrics-staging/package/package.json`;
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

if (pkg.optionalDependencies) {
  for (const dep of nativeDeps) {
    delete pkg.optionalDependencies[dep];
  }
}
fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
EOF

cd "$TMPDIR/shared-metrics-staging/package"
npm pack --pack-destination="$TMPDIR" >/dev/null
mv "$TMPDIR"/instana-shared-metrics-*.tgz "$TMPDIR/shared-metrics.tgz"

# 3. Pack collector with native optionalDependencies stripped and monorepo deps pointing to local tarballs
echo "Staging and packing collector..."
cd "$REPO_ROOT/packages/collector"
npm pack --pack-destination="$TMPDIR" >/dev/null
tar -xzf "$TMPDIR"/instana-collector-*.tgz -C "$TMPDIR" # extracts to $TMPDIR/package

TMPDIR_PATH="$TMPDIR" node - "${NATIVE_DEPS[@]}" <<'EOF'
const fs = require('fs');
const nativeDeps = new Set(process.argv.slice(2));
const pkgPath = `${process.env.TMPDIR_PATH}/package/package.json`;
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

pkg.dependencies = pkg.dependencies || {};
pkg.dependencies['@instana/core'] = 'file:./core.tgz';
pkg.dependencies['@instana/shared-metrics'] = 'file:./shared-metrics.tgz';

if (pkg.optionalDependencies) {
  for (const dep of nativeDeps) {
    delete pkg.optionalDependencies[dep];
  }
}
fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
EOF

# Copy local tarballs into package directory for resolution
cp "$TMPDIR/core.tgz" "$TMPDIR/package/"
cp "$TMPDIR/shared-metrics.tgz" "$TMPDIR/package/"

# 4. Install all dependencies (including pure-JS optional dependencies, without native deps)
echo "Running: 'npm install --omit=dev --ignore-scripts' in $TMPDIR/package"
cd "$TMPDIR/package"
npm install --omit=dev --ignore-scripts

# Clean up temporary tarballs from the package directory
rm -f "$TMPDIR/package/core.tgz" "$TMPDIR/package/shared-metrics.tgz"

# 5. Restore the real versions of the monorepo dependencies in package.json and package-lock.json,
# the file:./*.tgz references were only needed to install the local builds.
COLLECTOR_PKG_JSON="$COLLECTOR_PKG_JSON" PKG_DIR="$TMPDIR/package" node <<'EOF'
const fs = require('fs');
const original = JSON.parse(fs.readFileSync(process.env.COLLECTOR_PKG_JSON, 'utf8'));
const files = ['package.json', 'package-lock.json'].map(f => `${process.env.PKG_DIR}/${f}`);

for (const file of files) {
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  const target = file.endsWith('package-lock.json') ? json.packages[''] : json;
  for (const dep of ['@instana/core', '@instana/shared-metrics']) {
    target.dependencies[dep] = original.dependencies[dep];
  }
  fs.writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`);
}
EOF

if command -v node >/dev/null 2>&1; then
  VERSION=$(node -e "console.log(require('./package.json').version)")
  NAME=$(node -e "console.log(require('./package.json').name.replace('@instana/',''))")
else
  echo "ERROR: node is required to read package.json version" >&2
  rm -rf "$TMPDIR"
  exit 1
fi

POSTFIX="${1:-${2:-${ZIP_POSTFIX:-}}}"
if [ -n "$POSTFIX" ]; then
  ZIPNAME="instana-${NAME}-${VERSION}-${POSTFIX}.zip"
else
  ZIPNAME="instana-${NAME}-${VERSION}.zip"
fi

echo "Running: 'zip -r $TMPDIR/package/$ZIPNAME .' in $TMPDIR/package"
zip -r "$TMPDIR/package/$ZIPNAME" . >/dev/null

echo "Done. Zip is located at: $TMPDIR/package/$ZIPNAME"

open "$TMPDIR" 2>/dev/null || true

exit 0
