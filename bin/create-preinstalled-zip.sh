#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

PACKAGES=("packages/collector" "packages/core" "packages/shared-metrics")

# Optional dependencies that contain native (C++) code. The zip must only contain pure JS dependencies for fedramp,
# so these are removed before packing. All other optional dependencies (e.g. tar) are pure JS and kept.
# Keep this list in sync with the optionalDependencies of the packages listed above.
NATIVE_DEPS=("@instana/autoprofile" "event-loop-stats" "gcstats.js")

COLLECTOR_PKG_JSON="$REPO_ROOT/packages/collector/package.json"

if command -v node >/dev/null 2>&1 && [ -f "$COLLECTOR_PKG_JSON" ]; then
  COLLECTOR_VERSION=$(node -e "console.log(require(process.argv[1]).version)" "$COLLECTOR_PKG_JSON")
fi

TMPDIR=$(mktemp -d "/tmp/collector-preinstalled-XXXX")
echo "Using temp dir $TMPDIR"

for PKG in "${PACKAGES[@]}"; do
  PKG_DIR="$REPO_ROOT/$PKG"
  echo "Packing package: $PKG_DIR"
  cd "$PKG_DIR"

  PKG_BASENAME=$(basename "$PKG_DIR")

  rm -f ${PKG_BASENAME}-*.tgz || true

  TGZ_OUTPUT=$(npm pack --silent 2>/dev/null || true)
  TGZ=$(echo "$TGZ_OUTPUT" | head -n1)

  if [ -z "$TGZ" ] || [ ! -f "$TGZ" ]; then
    TGZ=$(ls -1t ${PKG_BASENAME}-*.tgz 2>/dev/null | head -n1 || true)
  fi

  if [ -z "$TGZ" ] || [ ! -f "$TGZ" ]; then
    echo "ERROR: could not find generated .tgz file for $PKG" >&2
    exit 1
  fi

  # Move and normalize name in TMPDIR
  NORMALIZED_TGZ="$TMPDIR/${PKG_BASENAME}.tgz"
  mv "$TGZ" "$NORMALIZED_TGZ"
  echo "Moved $TGZ to $NORMALIZED_TGZ"
done

COLLECTOR_TGZ="$TMPDIR/collector.tgz"
if [ ! -f "$COLLECTOR_TGZ" ]; then
  echo "ERROR: collector tgz not found" >&2
  exit 1
fi

echo "Extracting collector package..."

tar -xzf "$COLLECTOR_TGZ" -C "$TMPDIR"

echo "Running: 'cd $TMPDIR/package'"
cd "$TMPDIR/package"

echo "Running: 'npm install --omit=dev --ignore-scripts' in $TMPDIR/package"
npm install --omit=dev --ignore-scripts

CORE_TGZ="$TMPDIR/core.tgz"
SHARED_TGZ="$TMPDIR/shared-metrics.tgz"

INSTALL_ARGS=()
if [ -f "$CORE_TGZ" ]; then
  INSTALL_ARGS+=("$CORE_TGZ")
else
  echo "WARNING: core tgz not found, skipping" >&2
fi
if [ -f "$SHARED_TGZ" ]; then
  INSTALL_ARGS+=("$SHARED_TGZ")
else
  echo "WARNING: shared-metrics tgz not found, skipping" >&2
fi

if [ ${#INSTALL_ARGS[@]} -gt 0 ]; then
  echo "Running: npm install --omit=dev --ignore-scripts ${INSTALL_ARGS[*]}"

  npm install --omit=dev --ignore-scripts "${INSTALL_ARGS[@]}"
else
  echo "No additional tgz packages to install"
fi

# Remove native (C++) optional dependencies, the zip must only contain pure JS dependencies.
for DEP in "${NATIVE_DEPS[@]}"; do
  echo "Running: 'npm uninstall $DEP --ignore-scripts'"
  npm uninstall "$DEP" --ignore-scripts >/dev/null 2>&1 || true
done

# Transitive dependencies (e.g. optional dependencies of shared-metrics) are not removed by npm uninstall. Every
# npm uninstall re-reifies the tree and would reinstall them, so they must be deleted after all npm commands ran.
for DEP in "${NATIVE_DEPS[@]}"; do
  if [ -d "node_modules/$DEP" ]; then
    echo "Removing leftover node_modules/$DEP"
    rm -rf "node_modules/$DEP"
  fi
done

# The tgz installs above leave file: references to the temp dir in package.json. Replace them with the installed
# versions so the package.json in the zip does not point to paths that only exist on this machine.
for DEP in "@instana/core" "@instana/shared-metrics"; do
  if [ -f "node_modules/$DEP/package.json" ]; then
    DEP_VERSION=$(node -p "require('./node_modules/$DEP/package.json').version")
    echo "Running: 'npm pkg set dependencies.$DEP=$DEP_VERSION'"
    npm pkg set "dependencies.$DEP=$DEP_VERSION"
  fi
done

# The lockfiles still contain file: entries for the tgz installs and list the removed native dependencies. Update
# them to match the cleaned up node_modules and package.json: point the two tgz packages to their registry
# versions, and drop the native dependencies together with their dependencies that are no longer used by anyone.
# The integrity of the local tgz files does not match the registry tarballs, so it is removed.
echo "Updating package-lock.json and node_modules/.package-lock.json"
node - "${NATIVE_DEPS[@]}" <<'EOF'
const fs = require('fs');

const nativeDeps = process.argv.slice(2);
const tgzDeps = ['@instana/core', '@instana/shared-metrics'];

for (const file of ['package-lock.json', 'node_modules/.package-lock.json']) {
  if (!fs.existsSync(file)) continue;

  const lock = JSON.parse(fs.readFileSync(file, 'utf8'));
  const pkgs = lock.packages;

  for (const name of tgzDeps) {
    const entry = pkgs[`node_modules/${name}`];
    if (!entry) continue;
    entry.resolved = `https://registry.npmjs.org/${name}/-/${name.split('/').pop()}-${entry.version}.tgz`;
    delete entry.integrity;
    if (pkgs[''] && pkgs[''].dependencies) pkgs[''].dependencies[name] = entry.version;
  }

  const orphanCandidates = new Set();
  for (const name of nativeDeps) {
    const entry = pkgs[`node_modules/${name}`];
    if (!entry) continue;
    Object.keys(entry.dependencies || {}).forEach(dep => orphanCandidates.add(dep));
    delete pkgs[`node_modules/${name}`];
  }

  for (const dep of orphanCandidates) {
    const stillUsed = Object.values(pkgs).some(
      p => (p.dependencies && p.dependencies[dep]) ||
        (p.optionalDependencies && p.optionalDependencies[dep]) ||
        (p.peerDependencies && p.peerDependencies[dep])
    );
    if (!stillUsed) {
      delete pkgs[`node_modules/${dep}`];
      fs.rmSync(`node_modules/${dep}`, { recursive: true, force: true });
    }
  }

  fs.writeFileSync(file, `${JSON.stringify(lock, null, 2)}\n`);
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

POSTFIX="${2:-${ZIP_POSTFIX:-}}"
if [ -n "$POSTFIX" ]; then
  ZIPNAME="instana-${NAME}-${VERSION}-${POSTFIX}.zip"
else
  ZIPNAME="instana-${NAME}-${VERSION}.zip"
fi

echo "Running: 'zip -r $TMPDIR/package/$ZIPNAME .' in $TMPDIR/package"
zip -r "$TMPDIR/package/$ZIPNAME" . >/dev/null

echo "Done. Zip is located at: $TMPDIR/package/$ZIPNAME"

open "$TMPDIR"

exit 0
