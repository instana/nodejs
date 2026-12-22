/*
 * (c) Copyright IBM Corp. 2026
 */

/* eslint-disable */

'use strict';

const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

const REPO_ROOT = path.join(__dirname, '../..');
const CURRENCIES_DIR = path.join(REPO_ROOT, 'packages/collector/test/integration/currencies');
const DEFAULT_NODE_VERSION = fs.readFileSync(path.join(REPO_ROOT, '.nvmrc'), 'utf-8').trim();
const DEFAULT_NODE_MAJOR = DEFAULT_NODE_VERSION.split('.')[0];

const sidecarsData = require('../assets/docker-services.json');

const whatArg = process.argv.find(a => a.startsWith('--what='));
const nodeArg = process.argv.find(a => a.startsWith('--node-version='));
const modeArg = process.argv.find(a => a.startsWith('--mode='));

const MODE = modeArg ? modeArg.split('=')[1] : 'all'; // 'all' | 'pr' | 'main' | 'manual' | 'contribution'
if (!['all', 'pr', 'main', 'manual', 'contribution'].includes(MODE)) {
  console.error(`Unknown --mode: ${MODE}. Use 'all', 'pr', 'main', 'manual' or 'contribution'.`);
  process.exit(1);
}

// All targets to generate when --what is omitted
const ALL_CURRENCY_GROUPS = fs.readdirSync(CURRENCIES_DIR).map(g => `collector-currencies-${g}`);
const ALL_SIMPLE_TARGETS = [
  'collector-metrics',
  'collector-misc-and-unit',
  'cloud',
  'autoprofile',
  'core-group',
  'opentelemetry',
  'pr-general',
  'pr-verify',
  'upload-currency-report'
];
const ALL_TARGETS = ['default', ...ALL_CURRENCY_GROUPS, ...ALL_SIMPLE_TARGETS];

// 'manual' folder is identical to 'main' (ci-listener, code-build tasks)
// 'contribution' folder is identical to 'manual', but with the security checks (code-checks) enabled.
// It is used to run fork PRs (see .sps/scripts/run-contribution-pr.sh), because PR triggers do not run for forks.

const TARGET = whatArg ? whatArg.split('=')[1] : null;
const NODE_IMAGE = 'mirror.gcr.io/library/node:24';
const NETWORK_FILTER_IMAGE = 'mirror.gcr.io/monadicalsas/network-filter:v0.3.0';
const SIDECAR_NETWORK = 'offline-net';

function sidecar(name) {
  return sidecarsData.sidecars.find(s => s.name === name);
}

function dockerPullScript(name) {
  const s = sidecar(name);
  if (!s || !s.image) return '';
  const img = JSON.stringify(s.image.trim());
  const platform = s.platform ? ` ${JSON.stringify(s.platform)}` : '';
  return `docker_pull_retry ${img}${platform}`;
}

function dockerRunScript(name, options = {}) {
  const s = sidecar(name);
  if (!s) throw new Error(`Unknown sidecar: ${name}`);

  const lines = [`docker run -d --network ${options.network || SIDECAR_NETWORK} --name ${name}`];

  if (s.platform) {
    lines.push(`  --platform ${s.platform}`);
  }

  if (s.privileged) {
    lines.push(`  --privileged`);
  }

  if (s.tmpfs) {
    for (const t of s.tmpfs) {
      lines.push(`  --tmpfs ${t}`);
    }
  }

  if (s.volumes) {
    for (const v of s.volumes) {
      lines.push(`  -v ${v}`);
    }
  }

  if (s.env) {
    for (const e of s.env) {
      lines.push(`  -e ${e.name}=${JSON.stringify(e.value)}`);
    }
  }

  if (s.command) {
    const [entrypoint, ...rest] = s.command;
    lines.push(`  --entrypoint ${JSON.stringify(entrypoint)}`);
    lines.push(`  ${JSON.stringify(s.image.trim())}`);
    if (rest.length) lines[lines.length - 1] += ` ${rest.map(a => JSON.stringify(a)).join(' ')}`;
    if (s.args) lines[lines.length - 1] += ` ${s.args.map(a => JSON.stringify(a)).join(' ')}`;
  } else {
    lines.push(`  ${JSON.stringify(s.image.trim())}`);
    if (s.args) {
      lines[lines.length - 1] += ` ${s.args.map(a => JSON.stringify(a)).join(' ')}`;
    }
  }

  return lines.map((l, i) => (i < lines.length - 1 ? l + ' \\' : l)).join('\n');
}

function socatForwardScript(name) {
  const s = sidecar(name);
  if (!s || !s.ports || s.ports.length === 0) return '';
  const varName = `SIDECAR_IP`;
  const lines = [`${varName}=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' ${name})`];

  // When FILTER_CTR is set the test container runs --network container:$FILTER_CTR and
  // shares FILTER_CTR's network namespace. The host-side socat listeners below are in the
  // host netns and are invisible inside that namespace, so we also start a socat container
  // that shares FILTER_CTR's netns to bind the same ports on 127.0.0.1 there.
  //
  // nsenter is not viable in the DinD runner (no privilege to reassociate netns).
  // --network container:EXITED_CTR works because Docker preserves the network namespace
  // of a container until docker rm, even after its init process exits.
  //
  // The socat image is built from mirror.gcr.io/library/alpine (already mirrored) during
  // the npm-install phase when the runner still has egress. It is tagged locally so it is
  // available offline once the isolated network is up.

  for (const p of s.ports) {
    const [hostPort, containerPort] = p.split(':');
    // Host-side forwarders (used by anything running in the host netns).
    lines.push(`socat TCP-LISTEN:${hostPort},fork,reuseaddr,bind=127.0.0.1 TCP:$${varName}:${containerPort} &`);
    lines.push(`socat TCP6-LISTEN:${hostPort},fork,reuseaddr,bind=[::1],ipv6only=1 TCP:$${varName}:${containerPort} &`);

    // Forwarder inside FILTER_CTR's netns.
    lines.push(`if [ -n "\${FILTER_CTR:-}" ]; then`);
    lines.push(`  docker run -d --rm --network "container:\${FILTER_CTR}" --name "socat-${name}-${hostPort}-\$\$" \\`);
    lines.push(`    socat-fwd \\`);
    lines.push(`    TCP-LISTEN:${hostPort},fork,reuseaddr,bind=127.0.0.1 TCP:$${varName}:${containerPort}`);
    // Probe the port from inside the same netns to confirm the forwarder is ready.
    // Override the socat entrypoint with sh to run the nc readiness loop.
    lines.push(`  timeout 30 docker run --rm --network "container:\${FILTER_CTR}" --entrypoint sh socat-fwd \\`);
    lines.push(`    -c 'until nc -z 127.0.0.1 ${hostPort} 2>/dev/null; do sleep 1; done'`);
    lines.push(`fi`);
  }
  return lines.join('\n');
}

function readinessScript(name) {
  const s = sidecar(name);
  if (!s) return '';

  switch (name) {
    case 'elasticsearch':
      return (
        'echo "Waiting for Elasticsearch to be ready..."\n' +
        'timeout 120 bash -c \\\n' +
        '  \'until curl -sf http://127.0.0.1:9200/_cluster/health | grep -q \'\\\'\'"status":"green"\\|"status":"yellow"\'\\\'\' ; do sleep 3; done\'\n' +
        'echo "Elasticsearch is ready."'
      );
    case 'oracledb':
      // Wait until FREEPDB1 registers with the Oracle listener.
      // grep -qi: case-insensitive — gvenzl image reports "freepdb1" (lowercase).
      return [
        'echo "Waiting for Oracle FREEPDB1..."',
        'timeout 180 bash -c \\',
        '  \'until docker exec oracledb lsnrctl status 2>/dev/null | grep -qi "FREEPDB1"; do sleep 5; done\'',
        'echo "Oracle FREEPDB1 is ready."'
      ].join('\n');
    case 'rabbitmq':
      return 'timeout 120 bash -c \\\n' + "  'until nc -z 127.0.0.1 5672 2>/dev/null; do sleep 2; done'";
    case 'kafka':
      // kafka readiness is handled by kafka-topics sidecar; just wait for port
      return 'timeout 120 bash -c \\\n' + "  'until nc -z 127.0.0.1 9092 2>/dev/null; do sleep 3; done'";
    case 'kafka-topics':
      // give the detached topic-creation container time to finish
      // 120s: kafka port opens before it is fully ready, topics creation can take >60s on slow CI
      return 'sleep 120';
    case 'zookeeper':
      return 'timeout 60 bash -c \\\n' + "  'until nc -z 127.0.0.1 2181 2>/dev/null; do sleep 2; done'";
    case 'postgres':
      return 'timeout 60 bash -c \\\n' + "  'until nc -z 127.0.0.1 5432 2>/dev/null; do sleep 2; done'";
    case 'mysql':
      return 'timeout 60 bash -c \\\n' + "  'until nc -z 127.0.0.1 3306 2>/dev/null; do sleep 2; done'";
    case 'mongodb':
      return 'timeout 60 bash -c \\\n' + "  'until nc -z 127.0.0.1 27017 2>/dev/null; do sleep 2; done'";
    case 'redis':
      return 'timeout 30 bash -c \\\n' + "  'until nc -z 127.0.0.1 6379 2>/dev/null; do sleep 1; done'";
    case 'redis-cluster':
      return 'timeout 30 bash -c \\\n' + "  'until nc -z 127.0.0.1 7000 2>/dev/null; do sleep 1; done'";
    case 'ibm_db':
      return (
        'timeout 300 bash -c \\\n' +
        '  \'until docker exec ibm_db bash -c "su - node -c \\"db2 connect to nodedb && db2 \\\\\\"select 1 from sysibm.sysdummy1\\\\\\"\\"" > /dev/null 2>&1; do sleep 5; done\''
      );
    case 'localstack':
    case 'localstack-kinesis':
      return 'timeout 60 bash -c \\\n' + "  'until nc -z 127.0.0.1 4566 2>/dev/null; do sleep 2; done'";
    case 'pubsub-emulator':
      return 'timeout 60 bash -c \\\n' + "  'until nc -z 127.0.0.1 8085 2>/dev/null; do sleep 2; done'";
    case 'fake-gcs-server':
      return (
        'timeout 30 bash -c \\\n' + "  'until curl -sf http://127.0.0.1:4443/storage/v1/b >/dev/null; do sleep 2; done'"
      );
    default:
      if (s.readinessProbe) {
        const probe = s.readinessProbe;
        if (probe.tcpSocket) {
          const port = probe.tcpSocket.port;
          return `timeout 60 bash -c \\\n` + `  'until nc -z 127.0.0.1 ${port} 2>/dev/null; do sleep 2; done'`;
        }
        if (probe.httpGet) {
          const port = probe.httpGet.port;
          const path = probe.httpGet.path || '/';
          return (
            `timeout 60 bash -c \\\n` +
            `  'until curl -sf http://127.0.0.1:${port}${path} >/dev/null; do sleep 2; done'`
          );
        }
      }
      return 'sleep 60';
  }
}

function readNeeds(folder) {
  const needsPath = path.join(folder, '.needs');
  if (!fs.existsSync(needsPath)) return [];
  return fs
    .readFileSync(needsPath, 'utf-8')
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean);
}

/**
 * Returns script lines that build a local `socat-fwd` Docker image.
 *
 * The image is built from mirror.gcr.io/library/alpine (already mirrored in CI)
 * with socat and netcat added via apk. It must be built while the runner still
 * has egress — i.e. before the internal offline-net is created.
 *
 * The image is used by socatForwardScript() to run socat inside FILTER_CTR's
 * network namespace via --network container:$FILTER_CTR, which is the only
 * approach that works in the DinD environment (nsenter cannot reassociate netns).
 */
function buildSocatFwdImageLines() {
  return [
    'docker_pull_retry "mirror.gcr.io/library/alpine:3"',
    "docker build -t socat-fwd - <<'DOCKERFILE'",
    'FROM mirror.gcr.io/library/alpine:3',
    'RUN apk add --no-cache socat netcat-openbsd',
    'ENTRYPOINT ["socat"]',
    'DOCKERFILE'
  ];
}

/**
 * Generic collector task builder.
 * Produces the shell script and SPS task object for one pipeline step that
 * runs a subset of collector integration tests.
 *
 * @param {string}   taskSlug    - Unique slug appended to the task name prefix
 *                                 (e.g. "collector-metrics", "misc-1", "messaging-node-rdkafka-other")
 * @param {string}   displayName - Human-readable label shown in the SPS UI
 * @param {string[]} paths       - One or more paths relative to packages/collector that are
 *                                 passed as roots to `find … -name '*.test.js'`
 * @param {string[]} needs       - Sidecar names required by this task (from .needs)
 */
function buildCollectorTask(taskSlug, displayName, paths, needs, options = {}) {
  const scriptLines = ['#!/usr/bin/env bash', 'set -eo pipefail', ''];
  scriptLines.push('node_version="${node_version:-$(get_env node-version "$(get_env NODE_VERSION "")")}"');
  scriptLines.push('REPO_DIR="$WORKSPACE/$(load_repo app-repo path)"');
  scriptLines.push('cd "$REPO_DIR"');
  scriptLines.push('');
  scriptLines.push('# install docker client');
  scriptLines.push(dockerClientInstallScript());
  scriptLines.push('');
  scriptLines.push('# start network-filter sidecar');
  scriptLines.push(`FILTER_CTR="network-filter-${taskSlug}-\$\$"`);
  scriptLines.push('cleanup() {');
  scriptLines.push('  docker rm -f "$FILTER_CTR" 2>/dev/null || true');
  scriptLines.push('}');
  scriptLines.push('trap cleanup EXIT');
  scriptLines.push('');
  scriptLines.push(
    'ALLOWED_DOMAINS="registry.npmjs.org,registry.npmjs.com,npmjs.org,npmjs.com,raw.githubusercontent.com,github.com,api.github.com,objects.githubusercontent.com,release-assets.githubusercontent.com,nodejs.org,iam.cloud.ibm.com,s3.eu-de.cloud-object-storage.appdomain.cloud,binaries.prisma.sh,cdn.sheetjs.com"'
  );
  scriptLines.push('');
  scriptLines.push(`docker_pull_retry "${NETWORK_FILTER_IMAGE}"`);
  scriptLines.push('docker run --detach --name "$FILTER_CTR" \\');
  scriptLines.push('  --cap-add NET_ADMIN \\');
  scriptLines.push('  --env ALLOWED_DOMAINS="$ALLOWED_DOMAINS" \\');
  scriptLines.push(`  ${NETWORK_FILTER_IMAGE}`);
  scriptLines.push('');
  scriptLines.push('elapsed=0');
  scriptLines.push('until docker logs "$FILTER_CTR" 2>&1 | grep -qi "iptables"; do');
  scriptLines.push('  elapsed=$((elapsed + 1))');
  scriptLines.push('  if [ "$elapsed" -ge 30 ]; then');
  scriptLines.push('    echo "ERROR: network-filter did not become ready within 30s"');
  scriptLines.push('    docker logs "$FILTER_CTR" 2>&1 || true');
  scriptLines.push('    exit 1');
  scriptLines.push('  fi');
  scriptLines.push('  sleep 1');
  scriptLines.push('done');
  scriptLines.push('echo "network-filter ready after ${elapsed}s"');
  scriptLines.push('');

  if (needs.length > 0) {
    // Build the socat-fwd image while egress is still available (before offline-net).
    scriptLines.push('# build socat-fwd image (needed to forward ports into FILTER_CTR netns)');
    scriptLines.push(...buildSocatFwdImageLines());
    scriptLines.push('');
    scriptLines.push('# create isolated network');
    scriptLines.push(`docker network create --internal ${SIDECAR_NETWORK}`);
    scriptLines.push(`docker network connect ${SIDECAR_NETWORK} "$FILTER_CTR"`);
    scriptLines.push('');
  }

  scriptLines.push('NODE_MAJOR="${node_version%%.*}"');
  scriptLines.push('NODE_IMAGE="mirror.gcr.io/library/node:${NODE_MAJOR:-24}"');
  scriptLines.push('docker_pull_retry "$NODE_IMAGE"');
  scriptLines.push('');
  scriptLines.push('echo "Running npm install & test folder setup inside filtered container..."');
  scriptLines.push('docker run --rm \\');
  scriptLines.push('  --network "container:${FILTER_CTR}" \\');
  scriptLines.push('  --volume "$REPO_DIR:/work" \\');
  scriptLines.push('  --workdir /work \\');
  scriptLines.push('  "$NODE_IMAGE" \\');
  scriptLines.push(
    '  bash -c "bash bin/install-npm.sh && npm install --loglevel warn --ignore-scripts && node bin/create-version-test-folders.js"'
  );
  scriptLines.push('');

  if (needs.includes('oracledb')) {
    scriptLines.push('# start oracledb early — initialises during npm install');
    const pullOracle = dockerPullScript('oracledb');
    if (pullOracle) scriptLines.push(pullOracle);
    scriptLines.push(dockerRunScript('oracledb'));
    const socatOracle = socatForwardScript('oracledb');
    if (socatOracle) scriptLines.push(socatOracle);
    scriptLines.push('');
  }

  if (needs.length > 0) {
    for (const need of needs) {
      if (need === 'oracledb') {
        const wait = readinessScript(need);
        if (wait) {
          scriptLines.push(wait);
          scriptLines.push('');
        }
      } else {
        const s = sidecar(need);
        scriptLines.push(`# start ${need}`);
        const pullSidecar = dockerPullScript(need);
        if (pullSidecar) scriptLines.push(pullSidecar);
        if (s && s.bootstrap) {
          const { network: bootstrapNetwork, readinessCommand, timeoutSeconds } = s.bootstrap;
          // Some services require temporary egress at startup to lazily download backends.
          // Bootstrap on an external network, verify readiness, then isolate for tests.
          scriptLines.push(`docker network create ${bootstrapNetwork}`);
          scriptLines.push(dockerRunScript(need, { network: bootstrapNetwork }));
          scriptLines.push(`docker network connect ${SIDECAR_NETWORK} ${need}`);
          scriptLines.push(`timeout ${timeoutSeconds} bash -c \\`);
          scriptLines.push(`  'until docker exec ${need} ${readinessCommand} >/dev/null 2>&1; do sleep 2; done'`);
          scriptLines.push(`docker network disconnect ${bootstrapNetwork} ${need}`);
          scriptLines.push(`docker network rm ${bootstrapNetwork}`);
        } else {
          scriptLines.push(dockerRunScript(need));
        }
        const socat = socatForwardScript(need);
        if (socat) scriptLines.push(socat);
        const wait = readinessScript(need);
        if (wait) scriptLines.push(wait);
        scriptLines.push('');
      }
    }
  }

  scriptLines.push('# collect test files');
  scriptLines.push(`TEST_FILES=$(cd packages/collector && find \\`);
  for (const p of paths) scriptLines.push(`  ${p} \\`);
  scriptLines.push(`  -name '*.test.js' \\`);
  scriptLines.push(`  -not -path '*/node_modules/*' \\`);
  scriptLines.push(`  | sort | tr '\\n' ' ')`);
  scriptLines.push('');
  scriptLines.push('if [ -z "$TEST_FILES" ]; then');
  scriptLines.push(`  echo 'WARNING: No test files found for ${displayName} — skipping.'`);
  scriptLines.push('  exit 0');
  scriptLines.push('fi');
  scriptLines.push('');

  const extraEnvLines = [];
  if (needs.includes('elasticsearch')) {
    extraEnvLines.push('INSTANA_CONNECT_ELASTICSEARCH="127.0.0.1:9200" \\');
    extraEnvLines.push('INSTANA_CONNECT_ELASTICSEARCH_ALTERNATIVE="localhost:9200" \\');
  }
  if (needs.includes('oracledb')) extraEnvLines.push('INSTANA_CONNECT_ORACLEDB="localhost:1521" \\');
  if (needs.includes('localstack')) extraEnvLines.push('INSTANA_CONNECT_LOCALSTACK_AWS="http://127.0.0.1:4566" \\');
  if (needs.includes('azurite'))
    extraEnvLines.push('INSTANA_CONNECT_AZURE_BLOB_ENDPOINT="http://127.0.0.1:10000/devstoreaccount1" \\');
  if (needs.includes('pubsub-emulator')) {
    extraEnvLines.push('INSTANA_CONNECT_PUBSUB_EMULATOR_HOST="127.0.0.1:8085" \\');
    extraEnvLines.push('GCP_PROJECT="test-project" \\');
  }
  if (needs.includes('fake-gcs-server')) {
    extraEnvLines.push('INSTANA_CONNECT_GCS_EMULATOR_HOST="http://127.0.0.1:4443" \\');
    extraEnvLines.push('GCP_PROJECT="test-project" \\');
    extraEnvLines.push('GCS_SERVICE_ACCOUNT_EMAIL="test-service-account@test-project.iam.gserviceaccount.com" \\');
  }
  scriptLines.push(
    ...runWithRetryContainerLines(
      `coverage-ci --npm_command="test:ci:collector" --report_dir="${taskSlug}"`,
      extraEnvLines
    )
  );

  scriptLines.push('# Cleanup filter container so host has direct connectivity for uploads');
  scriptLines.push('cleanup');
  scriptLines.push('trap - EXIT');
  scriptLines.push('');

  scriptLines.push(...uploadTestFilesLines(taskSlug));
  scriptLines.push('exit $LAST_EXIT');

  const prefix = MODE === 'main' ? 'code-build' : 'pr-code-checks';
  // RFC 1123: lowercase only.
  const normalizedSlug = taskSlug.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
  const taskName = `${prefix}-${normalizedSlug}`;

  return {
    taskName,
    task: {
      from: MODE === 'main' ? 'code-build' : 'pr-code-checks',
      displayName,
      runtimeClassName: 'large',
      include: ['dind'],
      steps: [
        { name: 'peer-review', when: 'false' },
        { name: 'detect-secrets', when: 'false' },
        { name: 'compliance-checks', when: 'false' },
        {
          name: 'unit-test',
          displayName,
          image: NODE_IMAGE,
          include: ['docker-socket'],
          script: scriptLines.join('\n')
        },
        { name: 'sign-artifact', when: 'false' },
        { name: 'build-artifact', when: 'false' },
        { name: 'scan-artifact', when: 'false' }
      ]
    }
  };
}

/**
 * Read an optional `.split` marker from a currency package folder.
 *
 * Supported file contents:
 *
 *   <number>   Partition modes.json into that many roughly-equal groups.
 *              The simplest form — just write "4" to get 4 parallel tasks.
 *              If the number >= mode count each mode gets its own task.
 *
 *   true       One task per mode (all modes from modes.json, one each).
 *   (empty)    Same as true.
 *
 * Returns null       → no .split file; single task preserving original behaviour.
 * Returns string[][] → normalised groups of mode names to run per task.
 */
function readModeSplit(folder) {
  const splitPath = path.join(folder, '.split');
  if (!fs.existsSync(splitPath)) return null;

  const modesPath = path.join(folder, 'modes.json');
  if (!fs.existsSync(modesPath)) return null;
  const modes = JSON.parse(fs.readFileSync(modesPath, 'utf-8'));
  if (!Array.isArray(modes) || modes.length === 0) return null;

  const raw = fs.readFileSync(splitPath, 'utf-8').trim();
  const n = Number(raw);
  if (!isNaN(n) && n > 0) {
    const count = Math.min(Math.round(n), modes.length);
    const groups = [];
    const size = Math.ceil(modes.length / count);
    for (let i = 0; i < modes.length; i += size) {
      groups.push(modes.slice(i, i + size));
    }
    return groups;
  }

  console.error(`${splitPath}: unrecognised content "${raw}". Use a positive number (e.g. "4").`);
  process.exit(1);
}

function nodeVersionSwitchScript() {
  return [
    'node_version="${node_version:-$(get_env node-version "$(get_env NODE_VERSION "")")}"',
    'curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash',
    'export NVM_DIR="$HOME/.nvm"',
    '# shellcheck source=/dev/null',
    '. "$NVM_DIR/nvm.sh"',
    'nvm install "$node_version" --no-progress',
    'nvm use "$node_version"',
    'echo "Node.js: $(node --version)"'
  ].join('\n');
}

function dockerClientInstallScript() {
  return [
    'CODENAME=$(. /etc/os-release; echo "$VERSION_CODENAME")',
    'ARCH=$(dpkg --print-architecture)',
    'apt-get update -qq && apt-get install -y -qq ca-certificates curl gnupg netcat-openbsd socat',
    'install -m 0755 -d /etc/apt/keyrings',
    'curl -fsSL https://download.docker.com/linux/debian/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg',
    'chmod a+r /etc/apt/keyrings/docker.gpg',
    'echo "deb [arch=${ARCH} signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/debian ${CODENAME} stable" | tee /etc/apt/sources.list.d/docker.list > /dev/null',
    'apt-get update -qq && apt-get install -y -qq docker-ce-cli',
    "timeout 30 bash -c 'until [ -S /var/run/docker.sock ]; do sleep 1; done'",
    '',
    'docker_pull_retry() {',
    '  local img="$1"',
    '  local platform="${2:-}"',
    '  local platform_flag=""',
    '  [ -n "$platform" ] && platform_flag="--platform $platform"',
    '  for i in {1..3}; do',
    '    docker pull $platform_flag "$img" && break || {',
    '      if [ "$i" -eq 3 ]; then',
    '        echo "ERROR: Failed to pull $img after 3 attempts"',
    '        exit 1',
    '      fi',
    '      echo "Pull failed for $img, retrying in 5s (attempt $i/3)..."',
    '      sleep 5',
    '    }',
    '  done',
    '}'
  ].join('\n');
}

function runEsmReadLines() {
  // Read RUN_ESM from the pipeline trigger property (injected by run-pipeline.sh --esm true).
  // Falls back to empty string if not set, so tests run normally by default.
  return ['RUN_ESM="$(get_env RUN_ESM "")"'];
}

function runWithRetryLines(npmScript, envLines = [], withEsm = true) {
  return [
    ...(withEsm ? runEsmReadLines() : []),
    'retry=1',
    'while [ $retry -le 2 ]; do',
    '  LAST_EXIT=0',
    `  env -i \\`,
    '    PATH="$PATH" \\',
    '    HOME="$HOME" \\',
    '    CI=true \\',
    ...(withEsm ? ['    RUN_ESM="$RUN_ESM" \\'] : []),
    ...envLines.map(l => `    ${l}`),
    `    npm run ${npmScript} || LAST_EXIT=$?`,
    '  if [ $LAST_EXIT -eq 0 ]; then',
    '    break',
    '  fi',
    '  echo "Attempt $retry failed with exit code $LAST_EXIT — retrying..."',
    '  retry=$((retry + 1))',
    'done'
  ];
}

function runWithRetryContainerLines(npmScript, envLines = [], withEsm = true) {
  const dockerEnvFlags = [];
  for (const line of envLines) {
    const trimmed = line.trim().replace(/\\$/, '').trim();
    if (!trimmed) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx !== -1) {
      const name = trimmed.substring(0, eqIdx).trim();
      const value = trimmed.substring(eqIdx + 1).trim();
      dockerEnvFlags.push(`--env ${name}=${value}`);
    }
  }

  return [
    ...(withEsm ? runEsmReadLines() : []),
    'retry=1',
    'while [ $retry -le 2 ]; do',
    '  LAST_EXIT=0',
    '  docker run --rm \\',
    '    --network "container:${FILTER_CTR}" \\',
    '    --volume "$REPO_DIR:/work" \\',
    '    --workdir /work \\',
    '    --env CI=true \\',
    ...(withEsm ? ['    --env RUN_ESM="$RUN_ESM" \\'] : []),
    '    --env TEST_FILES="$TEST_FILES" \\',
    ...dockerEnvFlags.map(f => `    ${f} \\`),
    '    "$NODE_IMAGE" \\',
    `    npm run ${npmScript} || LAST_EXIT=$?`,
    '  if [ $LAST_EXIT -eq 0 ]; then',
    '    break',
    '  fi',
    '  echo "Attempt $retry failed with exit code $LAST_EXIT — retrying..."',
    '  retry=$((retry + 1))',
    'done'
  ];
}

function uploadLcovLines(taskSlug) {
  return [
    '',
    '# upload lcov coverage report to COS',
    `LCOV_FILE="coverage/${taskSlug}/lcov.info"`,
    'if [ -f "$LCOV_FILE" ] && [ -n "$COS_API_KEY" ] && [ -n "$GIT_COMMIT" ]; then',
    `  curl -sf -X PUT \\`,
    `    "${COS_ENDPOINT}/${COS_BUCKET}/test-results/\$GIT_COMMIT/coverage/${taskSlug}/lcov.info" \\`,
    '    -H "Authorization: Bearer $IAM_TOKEN" \\',
    '    -H "Content-Type: text/plain" \\',
    `    --data-binary @"\$LCOV_FILE" \\`,
    `    && echo "Uploaded lcov for ${taskSlug} → test-results/\$GIT_COMMIT/coverage/${taskSlug}/lcov.info" \\`,
    `    || echo "WARNING: Failed to upload lcov for ${taskSlug} (non-fatal)"`,
    'else',
    '  echo "WARNING: lcov file not found or credentials unavailable — skipping lcov upload"',
    'fi',
    ''
  ];
}

const COS_BUCKET = 'itp-nodejs-tracer-sps';
const COS_ENDPOINT = 'https://s3.eu-de.cloud-object-storage.appdomain.cloud';

function uploadTestFilesLines(taskSlug, { gitShaFallback = false } = {}) {
  return [
    '',
    '# upload executed test files + lcov coverage report to COS',
    'COS_API_KEY="$(get_secret ibm-object-storage-api-key)"',
    ...(gitShaFallback ? ['GIT_COMMIT="$(get_env commit_id "")"'] : ['GIT_COMMIT="$(get_env HEAD_SHA "")"']),
    'if [ -n "$COS_API_KEY" ] && [ -n "$GIT_COMMIT" ]; then',
    '  IAM_TOKEN=$(curl -sf -X POST "https://iam.cloud.ibm.com/identity/token" \\',
    '    -H "Content-Type: application/x-www-form-urlencoded" \\',
    '    -d "grant_type=urn:ibm:params:oauth:grant-type:apikey&apikey=$COS_API_KEY" \\',
    '    | grep -o \'"access_token":"[^"]*"\' | sed \'s/"access_token":"//;s/"//\')',
    `  curl -sf -X PUT \\`,
    `    "${COS_ENDPOINT}/${COS_BUCKET}/test-results/\$GIT_COMMIT/${taskSlug}.txt" \\`,
    '    -H "Authorization: Bearer $IAM_TOKEN" \\',
    '    -H "Content-Type: text/plain" \\',
    '    --data-binary "$(echo "$TEST_FILES" | tr \' \' \'\\n\' | sort)" \\',
    `    && echo "Uploaded test list for ${taskSlug} → test-results/\$GIT_COMMIT/${taskSlug}.txt" \\`,
    '    || echo "WARNING: Failed to upload test list for ' + taskSlug + ' (non-fatal)"',
    `  NODE_MAJOR="\${node_version%%.*}"`,
    `  if [ "\$NODE_MAJOR" != "${DEFAULT_NODE_MAJOR}" ]; then`,
    `    echo "Skip: lcov upload — not the development node major version (\$NODE_MAJOR != ${DEFAULT_NODE_MAJOR})"`,
    `  else`,
    `    LCOV_FILE="coverage/${taskSlug}/lcov.info"`,
    '    if [ -f "$LCOV_FILE" ]; then',
    `      curl -sf -X PUT \\`,
    `        "${COS_ENDPOINT}/${COS_BUCKET}/test-results/\$GIT_COMMIT/coverage/${taskSlug}/lcov.info" \\`,
    '        -H "Authorization: Bearer $IAM_TOKEN" \\',
    '        -H "Content-Type: text/plain" \\',
    `        --data-binary @"\$LCOV_FILE" \\`,
    `        && echo "Uploaded lcov for ${taskSlug} → test-results/\$GIT_COMMIT/coverage/${taskSlug}/lcov.info" \\`,
    `        || echo "WARNING: Failed to upload lcov for ${taskSlug} (non-fatal)"`,
    '    else',
    `      echo "WARNING: lcov not found at \$LCOV_FILE — skipping lcov upload"`,
    '    fi',
    '  fi',
    'else',
    '  echo "WARNING: COS credentials or git commit unavailable — skipping uploads"',
    'fi',
    ''
  ];
}

function findTestFolders(groupDir) {
  const folders = [];
  for (const entry of fs.readdirSync(groupDir)) {
    const fullPath = path.join(groupDir, entry);
    if (!fs.statSync(fullPath).isDirectory()) continue;
    if (entry.startsWith('@')) {
      for (const sub of fs.readdirSync(fullPath)) {
        const subPath = path.join(fullPath, sub);
        if (!fs.statSync(subPath).isDirectory()) continue;
        folders.push({ pkgName: `${entry}/${sub}`, folder: subPath });
      }
    } else {
      folders.push({ pkgName: entry, folder: fullPath });
    }
  }
  return folders;
}

/**
 * Build one or more collector task entries for a currency package.
 *
 * Without .split → one task, find roots at the package folder.
 * With .split    → one task per mode group; find roots are the per-mode
 *                  subdirectory paths derived from the mode name
 *                  (create-version-test-folders.js generates _v<ver>/<mode>/<mode>.test.js).
 *
 * Returns an array of { taskName, task } objects.
 */
function buildCurrencyTasks(pkgName, folder, group) {
  const needs = readNeeds(folder);
  const relFolder = path.relative(REPO_ROOT, folder).replace(/\\/g, '/');
  const relCollectorFolder = relFolder.replace('packages/collector/', '');
  // slug: for scoped packages (@scope/name) use only the package name part to keep slugs short;
  // for unscoped, use the full name. Then normalise dots/underscores to hyphens.
  const baseName = pkgName.includes('/') && pkgName.startsWith('@') ? pkgName.split('/')[1] : pkgName.replace(/@/g, '');
  const pkgSlug = baseName.replace(/[./_]/g, '-');

  const modeGroups = readModeSplit(folder); // null when no .split

  if (!modeGroups) {
    // Single task — all test files under the package folder
    return [buildCollectorTask(`collector-${group}-${pkgSlug}`, pkgName, [relCollectorFolder], needs)];
  }

  // Fan-out — one task per mode group, numbered 1..N.
  // Mode test files live at _v<ver>/<mode>/ — pass those dirs as find roots
  // so -name '*.test.js' picks up exactly the right tests with no extra filters.
  return modeGroups.map((modes, i) => {
    const index = i + 1;
    const displayName = `${pkgName}-${index}`;
    const modeDirs = fs.existsSync(folder)
      ? fs
          .readdirSync(folder)
          .filter(e => e.startsWith('_v'))
          .flatMap(v => modes.map(m => `${relCollectorFolder}/${v}/${m}`))
      : [relCollectorFolder];

    return buildCollectorTask(`collector-${group}-${pkgSlug}-${index}`, displayName, modeDirs, needs);
  });
}

function buildSimpleTask(
  taskSlug,
  displayName,
  testScript,
  needs = [],
  extraEnv = null,
  supportsEsm = false,
  needsRebuild = false
) {
  const scriptLines = ['#!/usr/bin/env bash', 'set -eo pipefail', ''];
  scriptLines.push('node_version="${node_version:-$(get_env node-version "$(get_env NODE_VERSION "")")}"');
  scriptLines.push('REPO_DIR="$WORKSPACE/$(load_repo app-repo path)"');
  scriptLines.push('cd "$REPO_DIR"');
  scriptLines.push('');
  scriptLines.push('# install docker client');
  scriptLines.push(dockerClientInstallScript());
  scriptLines.push('');
  scriptLines.push('# start network-filter sidecar');
  scriptLines.push(`FILTER_CTR="network-filter-${taskSlug}-\$\$"`);
  scriptLines.push('cleanup() {');
  scriptLines.push('  docker rm -f "$FILTER_CTR" 2>/dev/null || true');
  scriptLines.push('}');
  scriptLines.push('trap cleanup EXIT');
  scriptLines.push('');
  scriptLines.push(
    'ALLOWED_DOMAINS="registry.npmjs.org,registry.npmjs.com,npmjs.org,npmjs.com,raw.githubusercontent.com,github.com,api.github.com,objects.githubusercontent.com,release-assets.githubusercontent.com,nodejs.org,iam.cloud.ibm.com,s3.eu-de.cloud-object-storage.appdomain.cloud,binaries.prisma.sh,cdn.sheetjs.com"'
  );
  scriptLines.push('');
  scriptLines.push(`docker_pull_retry "${NETWORK_FILTER_IMAGE}"`);
  scriptLines.push('docker run --detach --name "$FILTER_CTR" \\');
  scriptLines.push('  --cap-add NET_ADMIN \\');
  scriptLines.push('  --env ALLOWED_DOMAINS="$ALLOWED_DOMAINS" \\');
  scriptLines.push(`  ${NETWORK_FILTER_IMAGE}`);
  scriptLines.push('');
  scriptLines.push('elapsed=0');
  scriptLines.push('until docker logs "$FILTER_CTR" 2>&1 | grep -qi "iptables"; do');
  scriptLines.push('  elapsed=$((elapsed + 1))');
  scriptLines.push('  if [ "$elapsed" -ge 30 ]; then');
  scriptLines.push('    echo "ERROR: network-filter did not become ready within 30s"');
  scriptLines.push('    docker logs "$FILTER_CTR" 2>&1 || true');
  scriptLines.push('    exit 1');
  scriptLines.push('  fi');
  scriptLines.push('  sleep 1');
  scriptLines.push('done');
  scriptLines.push('echo "network-filter ready after ${elapsed}s"');
  scriptLines.push('');

  if (needs.length > 0) {
    // Build the socat-fwd image while egress is still available (before offline-net).
    scriptLines.push('# build socat-fwd image (needed to forward ports into FILTER_CTR netns)');
    scriptLines.push(...buildSocatFwdImageLines());
    scriptLines.push('');
    scriptLines.push('# create isolated network');
    scriptLines.push(`docker network create --internal ${SIDECAR_NETWORK}`);
    scriptLines.push(`docker network connect ${SIDECAR_NETWORK} "$FILTER_CTR"`);
    scriptLines.push('');
  }

  scriptLines.push('NODE_MAJOR="${node_version%%.*}"');
  scriptLines.push('NODE_IMAGE="mirror.gcr.io/library/node:${NODE_MAJOR:-24}"');
  scriptLines.push('docker_pull_retry "$NODE_IMAGE"');
  scriptLines.push('');
  scriptLines.push('echo "Running npm install & test folder setup inside filtered container..."');
  scriptLines.push('docker run --rm \\');
  scriptLines.push('  --network "container:${FILTER_CTR}" \\');
  scriptLines.push('  --volume "$REPO_DIR:/work" \\');
  scriptLines.push('  --workdir /work \\');
  scriptLines.push('  "$NODE_IMAGE" \\');
  const rebuildCmd = needsRebuild ? ' && npm rebuild && npm run node_modules:exists --workspaces --if-present' : '';
  scriptLines.push(
    `  bash -c "bash bin/install-npm.sh && npm install --loglevel warn --ignore-scripts${rebuildCmd} && node bin/create-version-test-folders.js"`
  );
  scriptLines.push('');

  if (needs.length > 0) {
    for (const need of needs) {
      scriptLines.push(`# start ${need}`);
      const pullSidecar = dockerPullScript(need);
      if (pullSidecar) scriptLines.push(pullSidecar);
      scriptLines.push(dockerRunScript(need));
      const socat = socatForwardScript(need);
      if (socat) scriptLines.push(socat);
      const wait = readinessScript(need);
      if (wait) scriptLines.push(wait);
      scriptLines.push('');
    }
  }

  scriptLines.push('# collect test files');
  scriptLines.push(
    `TEST_FILES=\$(cd packages/${taskSlug} && find test -name '*test.js' -not -path '*/node_modules/*' | sort | tr '\\n' ' ')`
  );
  scriptLines.push('');

  if (extraEnv) {
    scriptLines.push(`export ${extraEnv}`);
    scriptLines.push('');
  }

  const simpleEnvLines = [];
  if (needs.includes('localstack')) simpleEnvLines.push('INSTANA_CONNECT_LOCALSTACK_AWS="http://127.0.0.1:4566" \\');
  if (extraEnv) {
    const varName = extraEnv.split('=')[0];
    simpleEnvLines.push(`${varName}="$${varName}" \\`);
  }

  scriptLines.push(
    ...runWithRetryContainerLines(
      `coverage-ci --npm_command="${testScript}" --report_dir="${taskSlug}"`,
      simpleEnvLines,
      supportsEsm
    )
  );

  scriptLines.push('# Cleanup filter container so host has direct connectivity for uploads');
  scriptLines.push('cleanup');
  scriptLines.push('trap - EXIT');
  scriptLines.push('');

  scriptLines.push(...uploadTestFilesLines(taskSlug));
  scriptLines.push('exit $LAST_EXIT');

  return {
    from: 'pr-code-checks',
    displayName,
    runtimeClassName: 'large',
    include: ['dind'],
    steps: [
      { name: 'peer-review', when: 'false' },
      { name: 'detect-secrets', when: 'false' },
      { name: 'compliance-checks', when: 'false' },
      {
        name: 'unit-test',
        displayName,
        image: NODE_IMAGE,
        include: ['docker-socket'],
        script: scriptLines.join('\n')
      },
      { name: 'sign-artifact', when: 'false' },
      { name: 'build-artifact', when: 'false' },
      { name: 'scan-artifact', when: 'false' }
    ]
  };
}

function buildGeneralTasks() {
  const prefix = MODE === 'main' ? 'code-build' : 'pr-code-checks';
  const rootTask = prefix;

  function task(displayName, cmd) {
    const script = [
      '#!/usr/bin/env bash',
      'set -eo pipefail',
      '',
      nodeVersionSwitchScript(),
      '',
      'cd "$WORKSPACE/$(load_repo app-repo path)"',
      'bash bin/install-npm.sh',
      'npm install --loglevel warn --ignore-scripts',
      '',
      'LAST_EXIT=0',
      `${cmd} || LAST_EXIT=$?`,
      'exit $LAST_EXIT'
    ].join('\n');

    return {
      from: rootTask,
      displayName,
      runtimeClassName: 'large',
      steps: [
        { name: 'peer-review', when: 'false' },
        { name: 'detect-secrets', when: 'false' },
        { name: 'compliance-checks', when: 'false' },
        { name: 'unit-test', displayName, image: NODE_IMAGE, script },
        { name: 'sign-artifact', when: 'false' },
        { name: 'build-artifact', when: 'false' },
        { name: 'scan-artifact', when: 'false' }
      ]
    };
  }

  const echoEnvScript = [
    '#!/usr/bin/env bash',
    'set -eo pipefail',
    '',
    '# ── Read trigger parameters ───────────────────────────────────────────────',
    'node_version="${node_version:-$(get_env node-version "$(get_env NODE_VERSION "")")}"',
    'RUN_ESM="$(get_env RUN_ESM "")"',
    '',
    'echo "Trigger params:"',
    'echo "  node-version = ${node_version}"',
    'echo "  RUN_ESM      = ${RUN_ESM:-<not set>}"',
    'echo ""',
    '',
    '# ── Switch to the requested Node version via nvm ──────────────────────────',
    'curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash',
    'export NVM_DIR="$HOME/.nvm"',
    '# shellcheck source=/dev/null',
    '. "$NVM_DIR/nvm.sh"',
    'nvm install "$node_version" --no-progress',
    'nvm use "$node_version"',
    '',
    'cd "$WORKSPACE/$(load_repo app-repo path)"',
    '',
    '# ── Runtime versions ──────────────────────────────────────────────────────',
    'echo "Using node:    $(node --version 2>/dev/null || echo \'Node.js not found\')"',
    'echo "Using npm:     $(npm --version 2>/dev/null || echo \'NPM not found\')"',
    "echo \"Architecture:  $(node -p 'process.arch' 2>/dev/null || echo 'Unknown')\"",
    '',
    '# ── ESM support ───────────────────────────────────────────────────────────',
    'if [ -n "$RUN_ESM" ] && [ "$RUN_ESM" = "true" ]; then',
    '  echo "ESM mode:      enabled (RUN_ESM=true)"',
    'else',
    '  echo "ESM mode:      disabled (RUN_ESM not set)"',
    'fi',
    '',
    'echo "Python3 version: $(python3 --version 2>/dev/null | head -n 1 || echo \'Python3 not found\')"',
    'echo "Make version:    $(make --version 2>/dev/null | head -n 1 || echo \'Make not found\')"',
    'echo "GCC version:     $(gcc --version 2>/dev/null | head -n 1 || echo \'GCC not found\')"',
    'echo "Node-gyp:        $(node-gyp --version 2>/dev/null || echo \'Node-gyp not found\')"',
    'echo ""',
    'echo "NPM config list:"',
    'LAST_EXIT=0',
    'npm config list || LAST_EXIT=$?',
    'exit $LAST_EXIT'
  ].join('\n');

  const echoEnvTaskName = `${prefix}-echo-env`;

  return {
    [echoEnvTaskName]: {
      from: rootTask,
      displayName: 'echo-env',
      runtimeClassName: 'large',
      steps: [
        { name: 'peer-review', when: 'false' },
        { name: 'detect-secrets', when: 'false' },
        { name: 'compliance-checks', when: 'false' },
        { name: 'unit-test', displayName: 'echo-env', image: NODE_IMAGE, script: echoEnvScript },
        { name: 'sign-artifact', when: 'false' },
        { name: 'build-artifact', when: 'false' },
        { name: 'scan-artifact', when: 'false' }
      ]
    },
    [`${prefix}-audit`]: task('audit', 'npm run audit'),
    [`${prefix}-lint`]: task('lint', 'npm run lint'),
    [`${prefix}-commitlint`]: task('commitlint', 'npm run commitlint'),
    [`${prefix}-depcheck`]: task('depcheck', 'npm run depcheck')
  };
}

function buildSonarTask(rootTask = 'pr-code-checks') {
  const isPR = rootTask === 'pr-code-checks';

  // Lines shared between PR and main: fetch IAM token + download all lcov reports from COS
  const downloadLcovLines = [
    '# ── Download lcov coverage reports from COS ──────────────────────────────',
    'node_version="${node_version:-$(get_env node-version "$(get_env NODE_VERSION "")")}"',
    `NODE_MAJOR="\${node_version%%.*}"`,
    `if [ "\$NODE_MAJOR" != "${DEFAULT_NODE_MAJOR}" ]; then`,
    `  echo "Skip: sonar lcov download — not the development node major version (\$NODE_MAJOR != ${DEFAULT_NODE_MAJOR})"`,
    'else',
    'COS_API_KEY="$(get_secret ibm-object-storage-api-key)"',
    'GIT_COMMIT="$(get_env HEAD_SHA "")"',
    'LCOV_PATHS=""',
    'if [ -n "$COS_API_KEY" ] && [ -n "$GIT_COMMIT" ]; then',
    '  IAM_TOKEN=$(curl -sf -X POST "https://iam.cloud.ibm.com/identity/token" \\',
    '    -H "Content-Type: application/x-www-form-urlencoded" \\',
    '    -d "grant_type=urn:ibm:params:oauth:grant-type:apikey&apikey=$COS_API_KEY" \\',
    '    | grep -o \'"access_token":"[^"]*"\' | sed \'s/"access_token":"//;s/"//\')',
    `  PREFIX="test-results/\$GIT_COMMIT/coverage"`,
    `  SLUGS=$(curl -sf \\`,
    `    "${COS_ENDPOINT}/${COS_BUCKET}?prefix=\$PREFIX/&delimiter=/" \\`,
    '    -H "Authorization: Bearer $IAM_TOKEN" \\',
    "    | grep -oP '(?<=<Prefix>)[^<]+(?=</Prefix>)' \\",
    '    | grep -v "^$PREFIX/$" \\',
    '    | sed "s|$PREFIX/||;s|/||")',
    '  mkdir -p coverage',
    '  for SLUG in $SLUGS; do',
    '    mkdir -p "coverage/$SLUG"',
    `    curl -sf \\`,
    `      "${COS_ENDPOINT}/${COS_BUCKET}/\$PREFIX/\$SLUG/lcov.info" \\`,
    '      -H "Authorization: Bearer $IAM_TOKEN" \\',
    '      -o "coverage/$SLUG/lcov.info" \\',
    '      && echo "  ✔ downloaded lcov for $SLUG" \\',
    '      || echo "  – no lcov for $SLUG (skipping)"',
    '  done',
    "  LCOV_PATHS=$(find coverage -name \"lcov.info\" | tr '\\n' ',' | sed 's/,$//')",
    '  echo "LCOV_PATHS=$LCOV_PATHS"',
    'else',
    '  echo "WARNING: COS credentials or git commit unavailable — skipping lcov download"',
    'fi',
    'fi',
    ''
  ].join('\n');

  const script = isPR
    ? [
        '#!/usr/bin/env bash',
        'set -eo pipefail',
        '',
        'SONAR_TOKEN="$(get_secret sonar-token)"',
        'if [ -z "$SONAR_TOKEN" ]; then',
        '  echo "ERROR: sonar-token pipeline property is not set — skipping Sonar analysis."',
        '  exit 1',
        'fi',
        '',
        'GH_TOKEN="$(get_secret gh-public-token)"',
        'GIT_COMMIT="$(get_env HEAD_SHA "")"',
        'REPO="instana/nodejs"',
        '',
        '# ── Wait for pr-verify to complete ───────────────────────────────────────',
        'echo "Waiting for pr-code-checks-verify to complete..."',
        'MAX_WAIT=3600',
        'POLL_INTERVAL=30',
        'ELAPSED=0',
        'while true; do',
        '  STATE=$(curl -sf \\',
        '    -H "Authorization: Bearer $GH_TOKEN" \\',
        '    -H "Accept: application/vnd.github+json" \\',
        '    "https://api.github.com/repos/$REPO/commits/$GIT_COMMIT/statuses?per_page=100" \\',
        "    | python3 -c \"import sys,json; d=json.load(sys.stdin); st=[r['state'] for r in d if r['context']=='tekton/pr-code-checks-verify/code-unit-tests']; print(st[0] if st else 'pending')\" 2>/dev/null || echo \"pending\")",
        '  echo "  pr-verify status: $STATE (${ELAPSED}s elapsed)"',
        '  if [ "$STATE" = "success" ] || [ "$STATE" = "failure" ]; then',
        '    echo "pr-verify completed with status: $STATE"',
        '    break',
        '  fi',
        '  if [ "$ELAPSED" -ge "$MAX_WAIT" ]; then',
        '    echo "ERROR: Timed out waiting for pr-verify"',
        '    exit 1',
        '  fi',
        '  sleep $POLL_INTERVAL',
        '  ELAPSED=$((ELAPSED + POLL_INTERVAL))',
        'done',
        '',
        'PR_NUMBER="$(get_env pr-id "")"',
        'PR_BRANCH="$(get_env pr-branch "")"',
        'TARGET_BRANCH="$(get_env target-branch "main")"',
        'PR_STATE="$(get_env pr-state "")"',
        '',
        'cd "$WORKSPACE/$(load_repo app-repo path)"',
        'bash bin/install-npm.sh',
        'npm install --loglevel warn --ignore-scripts',
        '',
        'echo "Running ESLint..."',
        'npx eslint packages/ -f json -o eslint-report.json || true',
        '',
        downloadLcovLines,
        'echo "Installing Sonar scanner..."',
        'npm install -g @sonar/scan@4.4.0',
        '',
        'if [ -n "$PR_NUMBER" ]; then',
        '  if [ "$PR_STATE" = "draft" ]; then',
        '    echo "PR is draft — skipping Sonar scan."',
        '  else',
        '    echo "Running Sonar scan for PR #${PR_NUMBER}..."',
        '    LCOV_ARGS=""',
        '    [ -n "$LCOV_PATHS" ] && LCOV_ARGS="-Dsonar.javascript.lcov.reportPaths=$LCOV_PATHS"',
        '    sonar -Dsonar.token="$SONAR_TOKEN" \\',
        '          -Dsonar.pullrequest.key="$PR_NUMBER" \\',
        '          -Dsonar.pullrequest.branch="$PR_BRANCH" \\',
        '          -Dsonar.pullrequest.base="$TARGET_BRANCH" \\',
        '          -Dsonar.newCode.referenceBranch="$TARGET_BRANCH" \\',
        '          $LCOV_ARGS',
        '  fi',
        'else',
        '  echo "No PR context found — running branch analysis..."',
        '  LCOV_ARGS=""',
        '  [ -n "$LCOV_PATHS" ] && LCOV_ARGS="-Dsonar.javascript.lcov.reportPaths=$LCOV_PATHS"',
        '  sonar -Dsonar.token="$SONAR_TOKEN" $LCOV_ARGS',
        'fi'
      ].join('\n')
    : [
        '#!/usr/bin/env bash',
        'set -eo pipefail',
        '',
        'SONAR_TOKEN="$(get_secret sonar-token)"',
        'if [ -z "$SONAR_TOKEN" ]; then',
        '  echo "ERROR: sonar-token pipeline property is not set — skipping Sonar analysis."',
        '  exit 1',
        'fi',
        '',
        'cd "$WORKSPACE/$(load_repo app-repo path)"',
        'bash bin/install-npm.sh',
        'npm install --loglevel warn --ignore-scripts',
        '',
        'echo "Running ESLint..."',
        'npx eslint packages/ -f json -o eslint-report.json || true',
        '',
        downloadLcovLines,
        'echo "Installing SonarCloud scanner..."',
        'npm install -g @sonar/scan@4.4.0',
        '',
        'echo "Running main branch Sonar analysis..."',
        'LCOV_ARGS=""',
        '[ -n "$LCOV_PATHS" ] && LCOV_ARGS="-Dsonar.javascript.lcov.reportPaths=$LCOV_PATHS"',
        'sonar -Dsonar.token="$SONAR_TOKEN" $LCOV_ARGS'
      ].join('\n');

  return {
    from: rootTask,
    displayName: 'sonar-analysis',
    runtimeClassName: 'large',
    steps: [
      { name: 'peer-review', when: 'false' },
      { name: 'detect-secrets', when: 'false' },
      { name: 'compliance-checks', when: 'false' },
      { name: 'unit-test', displayName: 'sonar-analysis', image: NODE_IMAGE, script },
      { name: 'sign-artifact', when: 'false' },
      { name: 'build-artifact', when: 'false' },
      { name: 'scan-artifact', when: 'false' }
    ]
  };
}

function buildUploadCurrencyReportTask() {
  const script = [
    '#!/usr/bin/env bash',
    'set -eo pipefail',
    '',
    'GH_ENTERPRISE_TOKEN="$(get_secret git-token)"',
    '',
    'cd "$WORKSPACE/$(load_repo app-repo path)"',
    'bash bin/install-npm.sh',
    'npm install --loglevel warn --ignore-scripts',
    '',
    'echo "Generating report..."',
    'node bin/dependencies/currency/generate-currency-report.js',
    'echo "Generated report."',
    '',
    '# Key Name: Tracer Reports 041425',
    'git clone https://oauth2:$GH_ENTERPRISE_TOKEN@github.ibm.com/instana/tracer-reports.git tracer-reports',
    'cd tracer-reports',
    '',
    'git pull origin main',
    'cp ../currency-report.md ./automated/currency/nodejs/report.md',
    '',
    'git config user.name "Instanacd PAT for GitHub Enterprise"',
    'git config user.email instana.ibm.github.enterprise@ibm.com',
    '',
    'git add .',
    '',
    'if git diff --cached --quiet; then',
    '  echo "No changes to commit. Currency report is already up to date."',
    '  exit 0',
    'fi',
    '',
    'git commit -m "chore: updated node.js currency report"',
    'git push origin main'
  ].join('\n');

  return {
    from: 'code-build',
    displayName: 'upload-currency-report',
    runtimeClassName: 'large',
    steps: [
      { name: 'unit-test', displayName: 'upload-currency-report', image: NODE_IMAGE, script },
      { name: 'sign-artifact', when: 'false' },
      { name: 'build-artifact', when: 'false' },
      { name: 'scan-artifact', when: 'false' }
    ]
  };
}

function buildListCveIssuesTask(from = 'code-build') {
  const script = [
    '#!/usr/bin/env bash',
    'set -eo pipefail',
    '',
    'export GH_HOST=github.ibm.com',
    'export GH_ENTERPRISE_TOKEN="$(get_secret git-token)"',
    'REPO="instana/instana-issues"',
    '',
    'mkdir -p -m 755 /etc/apt/keyrings',
    'wget -qO- https://cli.github.com/packages/githubcli-archive-keyring.gpg \\',
    '  | tee /etc/apt/keyrings/githubcli-archive-keyring.gpg > /dev/null',
    'chmod go+r /etc/apt/keyrings/githubcli-archive-keyring.gpg',
    'echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/githubcli-archive-keyring.gpg] \\',
    '  https://cli.github.com/packages stable main" \\',
    '  | tee /etc/apt/sources.list.d/github-cli.list > /dev/null',
    'apt-get update -qq && apt-get install -y -qq gh jq',
    '',
    'ISSUES=$(gh issue list \\',
    '  --repo "$REPO" \\',
    '  --state open \\',
    '  --limit 1000 \\',
    '  --json number,title,url,body \\',
    '  --jq \'.[] | select(.body | test("Subject:[[:space:]]*`?https://github[.]com/instana/nodejs`?([[:space:]]|$)")) | [.number, .title, .url] | @tsv\')',
    '',
    'if [[ -z "$ISSUES" ]]; then',
    '  echo "No open CVE issues found for https://github.com/instana/nodejs."',
    '  exit 0',
    'fi',
    '',
    'echo "Open CVE issues for https://github.com/instana/nodejs:"',
    "while IFS=$'\\t' read -r NUMBER TITLE URL; do",
    '  echo "  #${NUMBER}  ${TITLE}  ${URL}"',
    '  gh issue edit "$NUMBER" --repo "$REPO" --add-assignee "instana-simon" > /dev/null',
    'done <<< "$ISSUES"'
  ].join('\n');

  const prOnlySteps =
    from === 'pr-code-checks'
      ? [
          { name: 'peer-review', when: 'false' },
          { name: 'detect-secrets', when: 'false' },
          { name: 'compliance-checks', when: 'false' }
        ]
      : [];

  return {
    from,
    displayName: 'list-cve-issues',
    runtimeClassName: 'large',
    steps: [
      ...prOnlySteps,
      { name: 'unit-test', displayName: 'list-cve-issues', image: NODE_IMAGE, script },
      { name: 'sign-artifact', when: 'false' },
      { name: 'build-artifact', when: 'false' },
      { name: 'scan-artifact', when: 'false' }
    ]
  };
}

function baseConfig(fanOutTasks, rootTask = 'pr-code-checks') {
  return {
    version: '2',
    tasks: {
      [rootTask]: {
        runtimeClassName: 'large',
        steps: [
          { name: 'peer-review', when: 'false' },
          { name: 'detect-secrets', when: 'false' },
          { name: 'compliance-checks', when: 'false' },
          { name: 'unit-test', when: 'false' },
          { name: 'sign-artifact', when: 'false' },
          { name: 'build-artifact', when: 'false' },
          { name: 'scan-artifact', when: 'false' }
        ]
      },
      'code-pr-finish': { when: 'false' },
      'code-ci-finish': { when: 'false' },
      'deploy-checks': { when: false },
      'deploy-release': { when: false },
      ...fanOutTasks
    }
  };
}

const CODE_CHECKS_SKIPPED_COMMENT = [
  '# code-checks is skipped intentionally — this checks runs on dedicated security-check pipe only.',
  '# code-checks includes five steps: setup, detect-secrets, compliance-checks, peer-review, static-scan'
].join('\n');

function annotateYaml(output) {
  return output.replace(/^(  code-checks:)\n(\s+when: false)$/m, `${CODE_CHECKS_SKIPPED_COMMENT}\n$1\n$2`);
}

// Reports the real results of the security checks (detect-secrets, branch-protection, vulnerability-scan) as
// GitHub commit statuses. The PR triggers do not run for forks, so these statuses would never show up on a fork PR.
// The stage results API (get_data result <stage>) is empty in code-ci-finish, so the results are read from the
// DevSecOps evidence summary (load_file ibm-devsecops-evidence-summary): evidences[].evidence_type_id and
// evidences[].details.result.
// Nothing is reported for an evidence without a status, and anything but "success" is reported as "failure".
const SECURITY_CHECK_STATUS_SCRIPT = [
  '#!/usr/bin/env bash',
  'GH_TOKEN="$(get_secret gh-public-token)"',
  'GIT_COMMIT="$(get_env commit-id "")"',
  '# code-ci-finish does not see commit-id; fall back to the commit of the cloned app repo',
  'if [ -z "$GIT_COMMIT" ]; then GIT_COMMIT="$(load_repo app-repo commit 2>/dev/null || true)"; fi',
  'PIPELINE_RUN_URL="$(get_env PIPELINE_RUN_URL "")"',
  'echo "Commit for security check statuses: ${GIT_COMMIT:-<none>}"',
  'if [ -z "$GIT_COMMIT" ]; then echo "No commit found (commit-id, app-repo) - skipping security check statuses."; exit 0; fi',
  '',
  'SUMMARY_FILE="$(mktemp)"',
  'load_file ibm-devsecops-evidence-summary > "$SUMMARY_FILE" 2>/dev/null || true',
  'echo "Evidence summary: $(wc -c < "$SUMMARY_FILE") bytes"',
  '',
  '# Prints the status of the given evidence type from the evidence summary (empty if not found)',
  'evidence_status() {',
  '  node -e \'',
  '    const fs = require("fs");',
  '    let data; try { data = JSON.parse(fs.readFileSync(process.argv[1], "utf8")); } catch (e) { process.exit(0); }',
  '    const type = process.argv[2];',
  '    let found = "";',
  '    (function walk(o) {',
  '      if (!o || typeof o !== "object" || found) return;',
  '      const name = o.evidence_type_id || o.evidence_type || o.type || o.name || o.id;',
  '      const status = (o.details && o.details.result) || o.status || o.result || o.state;',
  '      if (typeof name === "string" && name.endsWith(type) && typeof status === "string") { found = status; return; }',
  '      if (Array.isArray(o)) o.forEach(walk);',
  '      else for (const k of Object.keys(o)) { if (k.endsWith(type) && typeof o[k] === "string") { found = o[k]; return; } walk(o[k]); }',
  '    })(data);',
  '    console.log(found);',
  '  \' "$1" "$2"',
  '}',
  '',
  'report() {',
  '  local stage="$1" evidence="$2" context result state',
  '  shift 2',
  '  result="$(evidence_status "$SUMMARY_FILE" "$evidence" 2>/dev/null || true)"',
  '  case "$result" in',
  '    success|passed|pass) state="success" ;;',
  '    failure|failed|fail|error) state="failure" ;;',
  "    *) echo \"No result for $evidence ('$result') - not reporting $*.\"; return 0 ;;",
  '  esac',
  '  for context in "$@"; do',
  '    HTTP=$(curl -s -o /dev/null -w "%{http_code}" \\',
  '      -X POST "https://api.github.com/repos/instana/nodejs/statuses/$GIT_COMMIT" \\',
  '      -H "Authorization: Bearer $GH_TOKEN" \\',
  '      -H "Accept: application/vnd.github+json" \\',
  '      -H "Content-Type: application/json" \\',
  '      -d "{\\"state\\":\\"$state\\",\\"target_url\\":\\"$PIPELINE_RUN_URL\\",\\"description\\":\\"Contribution pipeline: $stage $result\\",\\"context\\":\\"$context\\"}")',
  '    echo "Reported $context as $state for $GIT_COMMIT (HTTP $HTTP)."',
  '  done',
  '}',
  '',
  'report detect-secrets detect_secrets "tekton/pr-code-checks/code-detect-secrets"',
  'report branch-protection branch_protection "tekton/pr-code-checks/code-branch-protection"',
  'report vulnerability-scan code_vulnerability_scan "tekton/pr-code-checks/code-vulnerability-scan"'
].join('\n');

// Same as the given config, but without the skipped 'code-checks' task, so that the security checks run.
// The commit status context and description are renamed from "manual" to "contribution".
function toContributionConfig(config) {
  const contribution = JSON.parse(
    JSON.stringify(config)
      .replace(/sps\/manual\//g, 'sps/contribution/')
      .replace(/Manual pipeline/g, 'Contribution pipeline')
  );
  if (contribution.tasks) delete contribution.tasks['code-checks'];
  return contribution;
}

function writeConfig(name, prConfig, mainConfig, manualConfig) {
  function write(filePath, config) {
    const outDir = path.dirname(filePath);
    fs.mkdirSync(outDir, { recursive: true });
    const output = annotateYaml(yaml.dump(config, { lineWidth: -1, quotingType: "'", forceQuotes: false }));
    fs.writeFileSync(filePath, output);
    console.log(`Written: ${filePath}`);
  }

  const spsDir = path.join(__dirname, '..');
  if (MODE === 'all' || MODE === 'pr')
    write(path.join(spsDir, 'pr', `pipeline-config-${name}.yaml`), toPrConfig(prConfig));
  if (MODE === 'all' || MODE === 'main') write(path.join(spsDir, 'main', `pipeline-config-${name}.yaml`), mainConfig);
  if (MODE === 'all' || MODE === 'manual')
    write(path.join(spsDir, 'manual', `pipeline-config-${name}.yaml`), manualConfig ?? mainConfig);
  if (MODE === 'all' || MODE === 'contribution')
    write(
      path.join(spsDir, 'contribution', `pipeline-config-${name}.yaml`),
      toContributionConfig(manualConfig ?? mainConfig)
    );
}

function writeDefaultConfig(prConfig, mainConfig, mainOnlyConfig) {
  const spsDir = path.join(__dirname, '..');
  function write(filePath, config) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const output = annotateYaml(yaml.dump(config, { lineWidth: -1, quotingType: "'", forceQuotes: false }));
    fs.writeFileSync(filePath, output);
    console.log(`Written: ${filePath}`);
  }
  if (MODE === 'all' || MODE === 'pr') write(path.join(spsDir, 'pr', 'pipeline-config.yaml'), toPrConfig(prConfig));
  if (MODE === 'all' || MODE === 'main')
    write(path.join(spsDir, 'main', 'pipeline-config.yaml'), mainOnlyConfig ?? mainConfig);
  if (MODE === 'all' || MODE === 'manual')
    write(path.join(spsDir, 'manual', 'pipeline-config.yaml'), mainOnlyConfig ?? mainConfig);
  if (MODE === 'all' || MODE === 'contribution') {
    const contributionConfig = toContributionConfig(mainOnlyConfig ?? mainConfig);
    // Only the security check config reports the real check results; code-ci-finish runs after all checks.
    contributionConfig.tasks['code-ci-finish'] = {
      steps: [{ name: 'run-stage', image: NODE_IMAGE, script: SECURITY_CHECK_STATUS_SCRIPT }]
    };
    write(path.join(spsDir, 'contribution', 'pipeline-config.yaml'), contributionConfig);
  }
  if (MODE === 'all') write(path.join(spsDir, 'pipeline-config.yaml'), toPrConfig(prConfig));
}

// Append a GitHub commit status call to every PR task script so that test failures
// are reported as "failure" on the commit instead of staying "pending".
// Uses HEAD_SHA (already set in PR scripts) and the context format that pr-verify polls:
// tekton/$TASK_NAME/code-unit-tests
function toPrConfig(prConfig) {
  const EXIT_MARKER = 'exit $LAST_EXIT';

  function appendPrCommitStatus(script) {
    if (typeof script !== 'string' || !script.includes(EXIT_MARKER)) return script;
    const statusLines = [
      '',
      '# report commit status to GitHub',
      'GH_TOKEN="$(get_secret gh-public-token)"',
      'GIT_COMMIT="$(get_env HEAD_SHA "")"',
      'PIPELINE_RUN_URL="$(get_env PIPELINE_RUN_URL "")"',
      'PIPELINE_RUN_URL="$(echo "$PIPELINE_RUN_URL" | sed \'s|\\(/runs/[0-9a-f-]*\\).*|\\1|\')"',
      'if [ -n "$GIT_COMMIT" ]; then',
      '  STATUS="success"',
      '  if [ $LAST_EXIT -ne 0 ]; then STATUS="failure"; fi',
      '  CURL_RESPONSE=$(curl -s -w "\\n%{http_code}" \\',
      '    -X POST "https://api.github.com/repos/instana/nodejs/statuses/$GIT_COMMIT" \\',
      '    -H "Authorization: Bearer $GH_TOKEN" \\',
      '    -H "Accept: application/vnd.github+json" \\',
      '    -H "Content-Type: application/json" \\',
      '    -d "{\\"state\\":\\"$STATUS\\",\\"target_url\\":\\"$PIPELINE_RUN_URL\\",\\"description\\":\\"PR pipeline $STATUS (Node ${node_version%%.*})\\",\\"context\\":\\"tekton/$TASK_NAME/code-unit-tests\\"}")',
      '  CURL_HTTP=$(echo "$CURL_RESPONSE" | tail -1)',
      '  CURL_BODY=$(echo "$CURL_RESPONSE" | sed \'$d\')',
      '  if [ "$CURL_HTTP" = "201" ]; then',
      '    echo "Commit status set to \'$STATUS\' for $GIT_COMMIT."',
      '  else',
      '    echo "WARNING: Failed to set commit status (non-fatal). HTTP $CURL_HTTP: $CURL_BODY"',
      '  fi',
      'else',
      '  echo "WARNING: HEAD_SHA not set — skipping commit status."',
      'fi'
    ];
    return script.replace(EXIT_MARKER, statusLines.join('\n') + '\n' + EXIT_MARKER);
  }

  // Deep-clone via YAML round-trip then patch every step script
  const raw = yaml.dump(prConfig, { lineWidth: -1 });
  const pr = yaml.load(raw);

  for (const task of Object.values(pr.tasks ?? {})) {
    for (const step of task.steps ?? []) {
      if (step.script) {
        step.script = appendPrCommitStatus(step.script);
      }
    }
  }

  return pr;
}

// Convert a pr config to a main config by swapping pr-code-checks → code-build task names.
// Strips the COS upload block from all task scripts — coverage upload is PR-only.
// Appends a GitHub commit status call after each test script.
function toMainConfig(prConfig, context = 'sps/main/$TASK_NAME', pipelineName = 'Main pipeline') {
  const UPLOAD_MARKER = '# upload executed test files to COS for coverage verification';
  const EXIT_MARKER = 'exit $LAST_EXIT';

  function stripUploadBlock(script) {
    if (typeof script !== 'string' || !script.includes(UPLOAD_MARKER)) return script;
    const lines = script.split('\n');
    const start = lines.findIndex(l => l.trimStart().startsWith(UPLOAD_MARKER));
    const end = lines.findIndex((l, i) => i > start && l.trimStart() === EXIT_MARKER);
    if (start === -1 || end === -1) return script;
    // Remove the upload block (start..end-1), keep exit $LAST_EXIT
    return [...lines.slice(0, start), ...lines.slice(end)].join('\n');
  }

  function appendCommitStatus(script) {
    if (typeof script !== 'string' || !script.includes(EXIT_MARKER)) return script;
    const statusLines = [
      '',
      '# report commit status to GitHub',
      'GH_TOKEN="$(get_secret gh-public-token)"',
      'GIT_COMMIT="$(get_env commit-id "${COMMIT_SHA:-}")"',
      'PIPELINE_RUN_URL="$(get_env PIPELINE_RUN_URL "")"',
      'PIPELINE_RUN_URL="$(echo "$PIPELINE_RUN_URL" | sed \'s|\\(/runs/[0-9a-f-]*\\).*|\\1|\')"',
      'if [ -n "$GIT_COMMIT" ]; then',
      '  STATUS="success"',
      '  if [ $LAST_EXIT -ne 0 ]; then STATUS="failure"; fi',
      '  CURL_RESPONSE=$(curl -s -w "\\n%{http_code}" \\',
      '    -X POST "https://api.github.com/repos/instana/nodejs/statuses/$GIT_COMMIT" \\',
      '    -H "Authorization: Bearer $GH_TOKEN" \\',
      '    -H "Accept: application/vnd.github+json" \\',
      '    -H "Content-Type: application/json" \\',
      '    -d "{\\"state\\":\\"$STATUS\\",\\"target_url\\":\\"$PIPELINE_RUN_URL\\",\\"description\\":\\"' +
        pipelineName +
        ' $STATUS (Node ${node_version%%.*})\\",\\"context\\":\\"' +
        context +
        '\\"}")',
      '  CURL_HTTP=$(echo "$CURL_RESPONSE" | tail -1)',
      '  CURL_BODY=$(echo "$CURL_RESPONSE" | sed \'$d\')',
      '  if [ "$CURL_HTTP" = "201" ]; then',
      '    echo "Commit status set to \'$STATUS\' for $GIT_COMMIT."',
      '  else',
      '    echo "WARNING: Failed to set commit status (non-fatal). HTTP $CURL_HTTP: $CURL_BODY"',
      '  fi',
      'else',
      '  echo "WARNING: commit-id not set — skipping commit status."',
      'fi'
    ];
    return script.replace(EXIT_MARKER, statusLines.join('\n') + '\n' + EXIT_MARKER);
  }

  // Deep-clone via YAML round-trip then patch task name prefix
  const raw = yaml.dump(prConfig, { lineWidth: -1 });
  const main = yaml.load(raw.replace(/\bpr-code-checks\b/g, 'code-build'));

  const CODE_CHECK_STEPS = new Set(['peer-review', 'detect-secrets', 'compliance-checks']);

  // Strip upload block and append commit status to every step script.
  // Remove code-check steps from all tasks — they are PR-only.
  for (const task of Object.values(main.tasks ?? {})) {
    if (Array.isArray(task.steps)) {
      task.steps = task.steps.filter(s => !CODE_CHECK_STEPS.has(s.name));
    }
    for (const step of task.steps ?? []) {
      if (step.script) {
        step.script = stripUploadBlock(step.script);
        step.script = step.script.replace(/get_env HEAD_SHA/g, 'get_env commit-id');
        step.script = appendCommitStatus(step.script);
      }
    }
  }

  main.tasks = { 'code-checks': { when: false }, ...main.tasks };

  return main;
}

function toManualConfig(prConfig) {
  return toMainConfig(prConfig, 'sps/manual/${node_version%%.*}/$TASK_NAME', 'Manual pipeline');
}

const SIMPLE_TARGETS = {
  'aws-lambda': { script: 'test:ci:aws-lambda', displayName: 'aws-lambda', needs: ['localstack'], needsRebuild: true },
  'aws-fargate': { script: 'test:ci:aws-fargate', displayName: 'aws-fargate', needsRebuild: true },
  'azure-container-services': {
    script: 'test:ci:azure-container-services',
    displayName: 'azure-container-services',
    needsRebuild: true
  },
  'google-cloud-run': { script: 'test:ci:google-cloud-run', displayName: 'google-cloud-run', needsRebuild: true },
  autoprofile: {
    script: 'test:ci:autoprofile',
    displayName: 'autoprofile',
    extraEnv: 'CI_AUTOPROFILE_TEST_FILES="$TEST_FILES"',
    needsRebuild: true
  },
  core: { script: 'test:ci:core', displayName: 'core' },
  'metrics-util': { script: 'test:ci:metrics-util', displayName: 'metrics-util' },
  'opentelemetry-exporter': { script: 'test:ci:opentelemetry-exporter', displayName: 'opentelemetry-exporter' },
  'opentelemetry-sampler': { script: 'test:ci:opentelemetry-sampler', displayName: 'opentelemetry-sampler' },
  serverless: { script: 'test:ci:serverless', displayName: 'serverless' },
  'serverless-collector': { script: 'test:ci:serverless-collector', displayName: 'serverless-collector' },
  'shared-metrics': { script: 'test:ci:shared-metrics', displayName: 'shared-metrics' }
};

const GROUP_TARGETS = {
  aws: ['aws-lambda', 'aws-fargate'],
  cloud: ['aws-lambda', 'aws-fargate', 'azure-container-services', 'google-cloud-run'],
  opentelemetry: ['opentelemetry-exporter', 'opentelemetry-sampler'],
  'core-group': ['core', 'metrics-util', 'serverless', 'serverless-collector', 'shared-metrics']
};

function generateOne(t) {
  if (t === 'default') {
    const prConfig = {
      version: '2',
      tasks: {
        'pr-code-checks': {
          steps: [
            { name: 'peer-review', when: 'false' },
            { name: 'detect-secrets' },
            { name: 'compliance-checks' },
            {
              name: 'unit-test',
              image: NODE_IMAGE,
              script: [
                '#!/usr/bin/env bash',
                'set -eo pipefail',
                nodeVersionSwitchScript(),
                '',
                'cd "$WORKSPACE/$(load_repo app-repo path)"',
                'bash bin/install-npm.sh',
                'npm install --loglevel warn --ignore-scripts',
                'node bin/create-version-test-folders.js'
              ].join('\n')
            }
          ]
        },
        'code-pr-finish': { when: 'false' },
        'sign-artifact': { when: 'false' },
        'deploy-checks': { when: 'false' },
        'deploy-release': { when: 'false' },
        'code-ci-finish': { when: 'false' },
        'pr-code-checks-list-cve-issues': buildListCveIssuesTask('pr-code-checks')
      }
    };

    const mainConfigTasks = {
      'code-build': {
        steps: [
          { name: 'unit-test', image: NODE_IMAGE, script: '#!/usr/bin/env bash\necho "General PR checks passed."' },
          { name: 'sign-artifact', when: 'false' },
          { name: 'build-artifact', when: 'false' },
          { name: 'scan-artifact', when: 'false' }
        ]
      },
      'sign-artifact': { when: 'false' },
      'deploy-checks': { when: 'false' },
      'deploy-release': { when: 'false' },
      'code-ci-finish': { when: 'false' }
    };
    const mainConfig = { version: '2', tasks: { 'code-checks': { when: false }, ...mainConfigTasks } };
    const mainOnlyConfig = {
      version: '2',
      tasks: { ...mainConfigTasks, 'code-build-list-cve-issues': buildListCveIssuesTask() }
    };
    writeDefaultConfig(prConfig, mainConfig, mainOnlyConfig);

    generateOne('pr-general');
  } else if (t.startsWith('collector-currencies-')) {
    const group = t.replace('collector-currencies-', '');
    const groupDir = path.join(CURRENCIES_DIR, group);
    if (!fs.existsSync(groupDir)) {
      console.error(`Unknown currency group: ${group}`);
      process.exit(1);
    }
    const folders = findTestFolders(groupDir);
    const fanOutTasks = {};
    for (const { pkgName, folder } of folders) {
      for (const { taskName, task } of buildCurrencyTasks(pkgName, folder, group)) {
        fanOutTasks[taskName] = task;
      }
    }
    const prConfig = baseConfig(fanOutTasks);
    writeConfig(t, prConfig, toMainConfig(prConfig), toManualConfig(prConfig));
  } else if (t === 'collector-metrics') {
    const { taskName, task } = buildCollectorTask(
      'collector-metrics',
      'collector-metrics',
      ['test/integration/metrics'],
      []
    );
    const prConfig = baseConfig({ [taskName]: task });
    writeConfig(t, prConfig, toMainConfig(prConfig), toManualConfig(prConfig));
  } else if (t === 'collector-misc-and-unit') {
    // Groups are defined in packages/collector/test/integration/misc/.split
    // (JSON object: { "group-name": ["subdir", ...], ... }).
    // Folders with a .needs file are auto-detected → misc-dind task (no .split entry needed).
    const miscDir = path.join(REPO_ROOT, 'packages/collector/test/integration/misc');

    // Auto-detect dind folders by presence of .needs
    const dindFolders = fs.existsSync(miscDir)
      ? fs
          .readdirSync(miscDir, { withFileTypes: true })
          .filter(e => e.isDirectory() && fs.existsSync(path.join(miscDir, e.name, '.needs')))
          .map(e => e.name)
      : [];
    const dindSet = new Set(dindFolders);

    // Load group definitions
    const miscSplitPath = path.join(miscDir, '.split');
    if (!fs.existsSync(miscSplitPath)) {
      console.error(`collector-misc: missing ${miscSplitPath}. Create it to define groups.`);
      process.exit(1);
    }

    // All non-dind dirs, sorted alphabetically (includes long_* — treated as regular misc tests).
    const allDirs = fs.existsSync(miscDir)
      ? fs
          .readdirSync(miscDir, { withFileTypes: true })
          .filter(e => e.isDirectory())
          .map(e => e.name)
          .sort()
      : [];
    const nonDindDirs = allDirs.filter(d => !dindSet.has(d));

    const splitRaw = fs.readFileSync(miscSplitPath, 'utf-8').trim();
    const splitN = Number(splitRaw);

    let splitDef;
    if (!isNaN(splitN) && splitN > 0) {
      const count = Math.min(Math.round(splitN), nonDindDirs.length);
      const size = Math.ceil(nonDindDirs.length / count);
      splitDef = {};
      for (let i = 0; i < nonDindDirs.length; i += size) {
        const groupIndex = Math.floor(i / size) + 1;
        splitDef[`misc-${groupIndex}`] = nonDindDirs.slice(i, i + size);
      }
    } else {
      let parsed;
      try {
        parsed = JSON.parse(splitRaw);
      } catch {
        console.error(
          `${miscSplitPath}: unrecognised content "${splitRaw}". Use a positive number (e.g. "3") or a JSON object.`
        );
        process.exit(1);
      }
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        console.error(`${miscSplitPath}: JSON value must be an object mapping group names to subdirectory arrays.`);
        process.exit(1);
      }
      splitDef = parsed;
      const allListed = new Set(Object.values(splitDef).flat());
      const unlisted = nonDindDirs.filter(d => !allListed.has(d));
      if (unlisted.length > 0) {
        console.error(
          `collector-misc: unlisted folders (not in .split, no .needs):\n` +
            unlisted.map(d => `  - ${d}`).join('\n') +
            `\nAdd them to a group in misc/.split and re-run the generator.`
        );
        process.exit(1);
      }
    }

    const fanOutTasks = {};

    // Non-dind groups — each entry in splitDef becomes one buildCollectorTask call
    for (const [groupName, subdirs] of Object.entries(splitDef)) {
      const paths = subdirs.filter(name => !dindSet.has(name)).map(name => `test/integration/misc/${name}`);
      const { taskName, task } = buildCollectorTask(groupName, `collector-${groupName}`, paths, []);
      fanOutTasks[taskName] = task;
    }

    // unit — collector unit tests (test/unit), no external deps needed
    {
      const { taskName, task } = buildCollectorTask('collector-unit', 'collector-unit', ['test/unit'], []);
      fanOutTasks[taskName] = task;
    }

    // misc-dind — auto-detected .needs folders, union of all their sidecar requirements
    if (dindFolders.length > 0) {
      const dindNeeds = [...new Set(dindFolders.flatMap(name => readNeeds(path.join(miscDir, name))))];
      const dindPaths = dindFolders.map(name => `test/integration/misc/${name}`);
      const { taskName, task } = buildCollectorTask('misc-dind', 'collector-misc-dind', dindPaths, dindNeeds);
      fanOutTasks[taskName] = task;
    }
    const prConfig = baseConfig(fanOutTasks);
    writeConfig(t, prConfig, toMainConfig(prConfig), toManualConfig(prConfig));
  } else if (GROUP_TARGETS[t]) {
    const members = GROUP_TARGETS[t];
    const fanOutTasks = {};
    for (const member of members) {
      const { script, displayName, needs = [], extraEnv, needsRebuild = false } = SIMPLE_TARGETS[member];
      fanOutTasks[`pr-code-checks-${member}`] = buildSimpleTask(
        member,
        displayName,
        script,
        needs,
        extraEnv,
        false,
        needsRebuild
      );
    }
    const prConfig = baseConfig(fanOutTasks);
    writeConfig(t, prConfig, toMainConfig(prConfig), toManualConfig(prConfig));
  } else if (t === 'pr-general') {
    const prConfig = baseConfig(buildGeneralTasks());
    writeConfig(
      'general',
      prConfig,
      toMainConfig(prConfig),
      toManualConfig(prConfig)
    );
  } else if (t === 'pr-verify') {
    // Count expected GitHub check-runs from all other PR pipeline configs.
    // Each task name becomes exactly one check-run on GitHub.
    // A task produces NO check-run when:
    //   - it has when:false at task level (e.g. deploy-checks, deploy-release), OR
    //   - it has no active unit-test step (pure infra tasks: code-pr-finish, code-ci-finish)
    const spsDir = path.join(__dirname, '..');
    const prDir = path.join(spsDir, 'pr');
    const seenTasks = new Set();
    for (const file of fs.readdirSync(prDir)) {
      if (!file.startsWith('pipeline-config-') || !file.endsWith('.yaml')) continue;
      if (file === 'pipeline-config-pr-verify.yaml') continue;
      const cfg = yaml.load(fs.readFileSync(path.join(prDir, file), 'utf8'));
      for (const [name, taskDef] of Object.entries(cfg.tasks || {})) {
        if (typeof taskDef !== 'object' || taskDef === null) continue;
        if (taskDef.when === false) continue;
        const steps = taskDef.steps ?? [];
        const unitTestStep = steps.find(s => s.name === 'unit-test' && s.when !== 'false');
        if (!unitTestStep) continue;
        seenTasks.add(name);
      }
    }
    const expectedChecks = seenTasks.size;

    const script = [
      '#!/usr/bin/env bash',
      'set -eo pipefail',
      '',
      'GH_TOKEN="$(get_secret gh-public-token)"',
      'COS_API_KEY="$(get_secret ibm-object-storage-api-key)"',
      'GIT_COMMIT="$(get_env HEAD_SHA "")"',
      'REPO="instana/nodejs"',
      '',
      'if [ -z "$GH_TOKEN" ] || [ -z "$COS_API_KEY" ] || [ -z "$GIT_COMMIT" ]; then',
      '  echo "ERROR: Missing required credentials or git commit — aborting"',
      '  exit 1',
      'fi',
      '',
      '# ── Fetch IAM token up-front (needed for progressive COS downloads) ─────',
      'echo "Fetching IAM token..."',
      'IAM_TOKEN=$(curl -s -X POST "https://iam.cloud.ibm.com/identity/token" \\',
      '  -H "Content-Type: application/x-www-form-urlencoded" \\',
      '  -d "grant_type=urn:ibm:params:oauth:grant-type:apikey&apikey=$COS_API_KEY" \\',
      "  | python3 -c \"import sys,json; print(json.load(sys.stdin).get('access_token',''))\")",
      'if [ -z "$IAM_TOKEN" ]; then',
      '  echo "ERROR: Failed to obtain IAM token — check ibm-object-storage-api-key secret"',
      '  exit 1',
      'fi',
      'echo "IAM token obtained."',
      '',
      'TMPDIR=$(mktemp -d)',
      'CLAIMED_FILE="$TMPDIR/all-claimed.txt"',
      'DOWNLOADED_FILE="$TMPDIR/downloaded.txt"   # tracks task slugs already fetched from COS',
      'touch "$CLAIMED_FILE" "$DOWNLOADED_FILE"',
      '',
      'cd "$WORKSPACE/$(load_repo app-repo path)"',
      'bash bin/install-npm.sh',
      'npm install --loglevel warn --ignore-scripts',
      'node bin/create-version-test-folders.js',
      '',
      '# Helper: download the COS result file for a single completed status context.',
      '# Context format: "tekton/pr-code-checks-<slug>/code-unit-tests"',
      '# Skips silently if already downloaded or if COS has no file for it.',
      'download_cos_result() {',
      '  local context="$1"',
      '  # Only handle collector task contexts (must have a slug after "pr-code-checks-")',
      '  [[ "$context" != tekton/pr-code-checks-*/* ]] && return 0',
      '  # Derive slug: strip "tekton/pr-code-checks-" prefix and "/code-unit-tests" suffix',
      '  local slug="${context#tekton/pr-code-checks-}"',
      '  slug="${slug%/code-unit-tests}"',
      '  grep -qxF "$slug" "$DOWNLOADED_FILE" && return 0',
      '  local key="test-results/$GIT_COMMIT/${slug}.txt"',
      '  local RESPONSE HTTP_CODE BODY',
      `  RESPONSE=$(curl -s -w "\\n%{http_code}" \\`,
      `    "https://s3.eu-de.cloud-object-storage.appdomain.cloud/${COS_BUCKET}/$key" \\`,
      '    -H "Authorization: Bearer $IAM_TOKEN")',
      '  HTTP_CODE=$(echo "$RESPONSE" | tail -1)',
      '  BODY=$(echo "$RESPONSE" | sed \'$d\')',
      '  if [ "$HTTP_CODE" = "200" ]; then',
      '    echo "  ✔ $slug"',
      '    echo "$BODY" >> "$CLAIMED_FILE"',
      '    echo "" >> "$CLAIMED_FILE"',
      '  elif [ "$HTTP_CODE" = "404" ]; then',
      '    echo "  – $slug (no COS file found yet)"',
      '  else',
      '    echo "  ✘ $slug HTTP $HTTP_CODE"',
      '  fi',
      '  echo "$slug" >> "$DOWNLOADED_FILE"',
      '}',
      '',
      '# Helper: fetch all commit statuses (handles pagination)',
      'fetch_statuses() {',
      '  local page=1',
      '  local accfile pagefile',
      '  accfile=$(mktemp)',
      '  pagefile=$(mktemp)',
      '  echo "[]" > "$accfile"',
      '  while true; do',
      '    curl -sf \\',
      '      -H "Authorization: Bearer $GH_TOKEN" \\',
      '      -H "Accept: application/vnd.github+json" \\',
      '      "https://api.github.com/repos/$REPO/commits/$GIT_COMMIT/statuses?per_page=100&page=$page" > "$pagefile"',
      '    local count',
      '    count=$(python3 -c "import sys,json; print(len(json.load(open(sys.argv[1]))))" "$pagefile" 2>/dev/null || echo 0)',
      '    # Append this page to accumulated results',
      '    python3 - "$accfile" "$pagefile" <<\'PYEOF\'',
      'import sys, json',
      'acc = json.load(open(sys.argv[1]))',
      'page = json.load(open(sys.argv[2]))',
      'acc.extend(page)',
      'json.dump(acc, open(sys.argv[1], "w"))',
      'PYEOF',
      '    [ "$count" -lt 100 ] && break',
      '    page=$((page + 1))',
      '  done',
      '  cat "$accfile"',
      '  rm -f "$accfile" "$pagefile"',
      '}',
      '',
      '# ── Phase 1: wait until all EXPECTED_CHECKS are registered ──────────────',
      `echo "Waiting for all ${expectedChecks} expected checks to be registered on commit $GIT_COMMIT..."`,
      'MAX_WAIT=3600',
      'POLL_INTERVAL=30',
      'ELAPSED=0',
      `EXPECTED_CHECKS=${expectedChecks}`,
      'while true; do',
      '  STATUSES=$(fetch_statuses)',
      '  # Count unique contexts (deduplicate — statuses API returns history, latest first)',
      "  OTHERS=$(echo \"$STATUSES\" | python3 -c \"import sys,json; d=json.load(sys.stdin); print(len(set(r['context'] for r in d if r['context'].startswith('tekton/pr-code-checks-') and not r['context'].startswith('tekton/pr-code-checks-verify') and not r['context'].startswith('tekton/pr-code-checks-sonar'))))\")",
      '  echo "  $OTHERS / $EXPECTED_CHECKS checks registered (${ELAPSED}s elapsed)"',
      '  if [ "$OTHERS" -ge "$EXPECTED_CHECKS" ]; then',
      '    echo "All expected checks are now registered."',
      '    break',
      '  fi',
      '  if [ "$ELAPSED" -ge "$MAX_WAIT" ]; then',
      '    echo "ERROR: Timed out after ${MAX_WAIT}s waiting for checks to be registered"',
      '    exit 1',
      '  fi',
      '  sleep $POLL_INTERVAL',
      '  ELAPSED=$((ELAPSED + POLL_INTERVAL))',
      'done',
      '',
      '# ── Phase 2: poll until all checks complete, download COS files eagerly ──',
      'echo "Polling for completions — downloading COS results as each check finishes..."',
      'echo ""',
      'echo "=== Tests that ran ==="',
      'while true; do',
      '  STATUSES=$(fetch_statuses)',
      '  # Download COS file for every completed (success/failure) code-unit-tests status',
      '  while IFS= read -r context; do',
      '    download_cos_result "$context"',
      "  done < <(echo \"$STATUSES\" | python3 -c \"import sys,json; d=json.load(sys.stdin); seen=set(); [print(r['context']) or seen.add(r['context']) for r in d if r['context'].endswith('/code-unit-tests') and r['context'] not in seen and r['state'] in ('success','failure') and not r['context'].startswith('tekton/pr-code-checks-verify') and not r['context'].startswith('tekton/sonar-analysis')]\")",
      '  PENDING=$(echo "$STATUSES" | python3 -c "import sys,json; d=json.load(sys.stdin); seen=set(); pending=0',
      'for r in d:',
      "    c=r['context']",
      "    if not c.endswith('/code-unit-tests') or c.startswith('tekton/pr-code-checks-verify') or c.startswith('tekton/sonar-analysis'): continue",
      '    if c in seen: continue',
      '    seen.add(c)',
      "    if r['state']=='pending': pending+=1",
      'print(pending)")',
      '  echo "  $PENDING checks still pending (${ELAPSED}s elapsed)"',
      '  if [ "$PENDING" -eq 0 ]; then',
      '    echo "All checks completed."',
      '    break',
      '  fi',
      '  if [ "$ELAPSED" -ge "$MAX_WAIT" ]; then',
      '    echo "ERROR: Timed out after ${MAX_WAIT}s waiting for checks to complete"',
      '    exit 1',
      '  fi',
      '  sleep $POLL_INTERVAL',
      '  ELAPSED=$((ELAPSED + POLL_INTERVAL))',
      'done',
      '',
      '# ── Phase 3: compare against all test files in repo ──────────────────────',
      'REPO_PATH="$WORKSPACE/$(load_repo app-repo path)"',
      'ALL_TESTS=$(find "$REPO_PATH/packages" \\',
      '  -name "*.test.js" \\',
      '  -not -path "*/node_modules/*" \\',
      '  | sed "s|$REPO_PATH/packages/[^/]*/||" | sort)',
      '',
      'UNCOVERED_LIST=""',
      'MISSING=0',
      'while IFS= read -r test_file; do',
      '  [ -z "$test_file" ] && continue',
      '  if ! grep -qF "$test_file" "$CLAIMED_FILE"; then',
      '    UNCOVERED_LIST="$UNCOVERED_LIST\\n  $test_file"',
      '    MISSING=$((MISSING + 1))',
      '  fi',
      'done <<< "$ALL_TESTS"',
      '',
      'TOTAL=$(echo "$ALL_TESTS" | wc -l | tr -d " ")',
      'CLAIMED_COUNT=$(sort -u "$CLAIMED_FILE" | grep -c "\\.test\\.js" || true)',
      '',
      'echo ""',
      'echo "=== Coverage Report ==="',
      'echo "Total test files in repo: $TOTAL"',
      'echo "Covered by tasks:         $CLAIMED_COUNT"',
      'echo "Not covered:              $MISSING"',
      '',
      'if [ "$MISSING" -gt 0 ]; then',
      '  echo ""',
      '  echo "=== Uncovered test files ==="',
      '  printf "%b\\n" "$UNCOVERED_LIST"',
      '  echo ""',
      '  echo "❌ $MISSING test file(s) not covered by any pipeline task"',
      '  FINAL_EXIT=1',
      'else',
      '  echo "✅ All $TOTAL test files are covered"',
      '  FINAL_EXIT=0',
      'fi',
      '',
      '# ── Phase 4: check all checks passed + post tekton/devsecops status ─────────',
      'echo ""',
      'echo "=== Final Status Check ==="',
      'STATUSES=$(fetch_statuses)',
      'FAILED_CHECKS=$(echo "$STATUSES" | python3 -c "import sys,json; d=json.load(sys.stdin); seen=set(); failed=[]',
      'for r in d:',
      "    c=r['context']",
      "    if not c.startswith('tekton/pr-code-checks-'): continue",
      "    if c.startswith('tekton/pr-code-checks-verify'): continue",
      "    if c.startswith('tekton/pr-code-checks-sonar'): continue",
      '    if c in seen: continue',
      '    seen.add(c)',
      "    if r['state'] == 'failure': failed.append(c)",
      "print('\\n'.join(failed))\")",
      'if [ -n "$FAILED_CHECKS" ]; then',
      '  echo "❌ The following pipeline checks failed:"',
      '  echo "$FAILED_CHECKS" | sed \'s/^/  /\'',
      '  FINAL_EXIT=1',
      'else',
      '  echo "✅ All pipeline checks passed"',
      'fi',
      '',
      '# ── Post tekton/devsecops commit status to GitHub ────────────────────────────',
      'PIPELINE_RUN_URL="$(get_env PIPELINE_RUN_URL "")"',
      'PIPELINE_RUN_URL="$(echo "$PIPELINE_RUN_URL" | sed \'s|\\(/runs/[0-9a-f-]*\\).*|\\1|\')"',
      'node_version="${node_version:-$(get_env node-version "$(get_env NODE_VERSION "")")}"',
      'if [ "$FINAL_EXIT" -eq 0 ]; then',
      '  DEVSECOPS_STATE="success"',
      '  DEVSECOPS_DESC="All PR checks passed"',
      'else',
      '  DEVSECOPS_STATE="failure"',
      '  DEVSECOPS_DESC="One or more PR checks failed"',
      'fi',
      'echo "Posting tekton/devsecops status: $DEVSECOPS_STATE"',
      'CURL_RESPONSE=$(curl -s -w "\\n%{http_code}" \\',
      '  -X POST "https://api.github.com/repos/$REPO/statuses/$GIT_COMMIT" \\',
      '  -H "Authorization: Bearer $GH_TOKEN" \\',
      '  -H "Accept: application/vnd.github+json" \\',
      '  -H "Content-Type: application/json" \\',
      '  -d "{\\"state\\":\\"$DEVSECOPS_STATE\\",\\"target_url\\":\\"$PIPELINE_RUN_URL\\",\\"description\\":\\"$DEVSECOPS_DESC\\",\\"context\\":\\"tekton/devsecops\\"}")',
      'CURL_HTTP=$(echo "$CURL_RESPONSE" | tail -1)',
      'CURL_BODY=$(echo "$CURL_RESPONSE" | sed \'$d\')',
      'if [ "$CURL_HTTP" = "201" ]; then',
      '  echo "tekton/devsecops status posted: $DEVSECOPS_STATE"',
      'else',
      '  echo "WARNING: Failed to post tekton/devsecops status (non-fatal). HTTP $CURL_HTTP: $CURL_BODY"',
      'fi',
      '',
      '# ── Post pr-verify own check-run status to GitHub ───────────────────────────',
      'VERIFY_STATE="$DEVSECOPS_STATE"',
      'VERIFY_DESC="$DEVSECOPS_DESC"',
      'CURL_RESPONSE=$(curl -s -w "\\n%{http_code}" \\',
      '  -X POST "https://api.github.com/repos/$REPO/statuses/$GIT_COMMIT" \\',
      '  -H "Authorization: Bearer $GH_TOKEN" \\',
      '  -H "Accept: application/vnd.github+json" \\',
      '  -H "Content-Type: application/json" \\',
      '  -d "{\\"state\\":\\"$VERIFY_STATE\\",\\"target_url\\":\\"$PIPELINE_RUN_URL\\",\\"description\\":\\"$VERIFY_DESC\\",\\"context\\":\\"tekton/pr-code-checks-verify/code-unit-tests\\"}")',
      'CURL_HTTP=$(echo "$CURL_RESPONSE" | tail -1)',
      'CURL_BODY=$(echo "$CURL_RESPONSE" | sed \'$d\')',
      'if [ "$CURL_HTTP" = "201" ]; then',
      '  echo "pr-verify status posted: $VERIFY_STATE"',
      'else',
      '  echo "WARNING: Failed to post pr-verify status (non-fatal). HTTP $CURL_HTTP: $CURL_BODY"',
      'fi',
      '',
      'exit $FINAL_EXIT'
    ].join('\n');

    const prConfig = {
      version: '2',
      tasks: {
        'pr-code-checks': {
          steps: [
            { name: 'peer-review', when: 'false' },
            { name: 'detect-secrets', when: 'false' },
            { name: 'compliance-checks', when: 'false' },
            { name: 'unit-test', image: NODE_IMAGE, script: '#!/usr/bin/env bash\necho "pr-verify starting..."' }
          ]
        },
        'code-pr-finish': { when: 'false' },
        'code-ci-finish': { when: 'false' },
        'deploy-checks': { when: false },
        'deploy-release': { when: false },
        'pr-code-checks-verify': {
          from: 'pr-code-checks',
          displayName: 'pr-verify',
          runtimeClassName: 'large',
          steps: [
            { name: 'peer-review', when: 'false' },
            { name: 'detect-secrets', when: 'false' },
            { name: 'compliance-checks', when: 'false' },
            { name: 'unit-test', displayName: 'pr-verify', image: NODE_IMAGE, script },
            { name: 'sign-artifact', when: 'false' },
            { name: 'build-artifact', when: 'false' },
            { name: 'scan-artifact', when: 'false' }
          ]
        },
        'sonar-analysis': buildSonarTask('pr-code-checks')
      }
    };
    if (MODE === 'all' || MODE === 'pr') {
      const output = yaml.dump(prConfig, { lineWidth: -1, quotingType: "'", forceQuotes: false });
      const prPath = path.join(spsDir, 'pr', 'pipeline-config-pr-verify.yaml');
      fs.writeFileSync(prPath, output);
      console.log(`Written: ${prPath}`);
    }

    const mainDir = path.join(spsDir, 'main');
    const expectedMainTasks = new Set();
    for (const file of fs.readdirSync(mainDir)) {
      if (!file.startsWith('pipeline-config-') || !file.endsWith('.yaml')) continue;
      const cfg = yaml.load(fs.readFileSync(path.join(mainDir, file), 'utf8'));
      for (const [name, taskDef] of Object.entries(cfg.tasks || {})) {
        if (typeof taskDef !== 'object' || taskDef === null) continue;
        if (taskDef.when === false || taskDef.when === 'false') continue;
        if (name.endsWith('-verify') || name.endsWith('-sonar')) continue;
        const steps = taskDef.steps ?? [];
        const unitTestStep = steps.find(s => s.name === 'unit-test' && s.when !== 'false');
        if (!unitTestStep) continue;
        // Only count tasks whose script actually posts a sps/main/* GitHub commit status
        if (!(unitTestStep.script ?? '').includes('sps/main/')) continue;
        expectedMainTasks.add(name);
      }
    }
    const expectedMainChecks = expectedMainTasks.size;

    const mainVerifyScriptLines = [
      '#!/usr/bin/env bash',
      'set -eo pipefail',
      '',
      'GH_TOKEN="$(get_secret gh-public-token)"',
      'GIT_COMMIT="$(get_env commit-id "${COMMIT_SHA:-}")"',
      'PIPELINE_RUN_URL="$(get_env PIPELINE_RUN_URL "")"',
      'PIPELINE_RUN_URL="$(echo "$PIPELINE_RUN_URL" | sed \'s|\\(/runs/[0-9a-f-]*\\).*|\\1|\')"',
      'REPO="instana/nodejs"',
      '',
      'if [ -z "$GH_TOKEN" ] || [ -z "$GIT_COMMIT" ]; then',
      '  echo "ERROR: Missing gh-public-token or commit-id — aborting"',
      '  exit 1',
      'fi',
      '',
      '# Helper: fetch all commit statuses (handles pagination)',
      'fetch_statuses() {',
      '  local page=1',
      '  local accfile pagefile',
      '  accfile=$(mktemp)',
      '  pagefile=$(mktemp)',
      '  echo "[]" > "$accfile"',
      '  while true; do',
      '    curl -sf \\',
      '      -H "Authorization: Bearer $GH_TOKEN" \\',
      '      -H "Accept: application/vnd.github+json" \\',
      '      "https://api.github.com/repos/$REPO/commits/$GIT_COMMIT/statuses?per_page=100&page=$page" > "$pagefile"',
      '    local count',
      '    count=$(python3 -c "import sys,json; print(len(json.load(open(sys.argv[1]))))" "$pagefile" 2>/dev/null || echo 0)',
      '    python3 - "$accfile" "$pagefile" <<\'PYEOF\'',
      'import sys, json',
      'acc = json.load(open(sys.argv[1]))',
      'page = json.load(open(sys.argv[2]))',
      'acc.extend(page)',
      'json.dump(acc, open(sys.argv[1], "w"))',
      'PYEOF',
      '    [ "$count" -lt 100 ] && break',
      '    page=$((page + 1))',
      '  done',
      '  cat "$accfile"',
      '  rm -f "$accfile" "$pagefile"',
      '}',
      '',
      '# ── Phase 1: wait until all expected sps/main/* checks are registered ───────',
      `echo "Waiting for all ${expectedMainChecks} expected checks to be registered on commit $GIT_COMMIT..."`,
      'MAX_WAIT=7200',
      'POLL_INTERVAL=60',
      'ELAPSED=0',
      `EXPECTED_CHECKS=${expectedMainChecks}`,
      'while true; do',
      '  STATUSES=$(fetch_statuses)',
      "  REGISTERED=$(echo \"$STATUSES\" | python3 -c \"import sys,json; d=json.load(sys.stdin); print(len(set(r['context'] for r in d if r['context'].startswith('sps/main/'))))\")",
      '  echo "  $REGISTERED / $EXPECTED_CHECKS checks registered (${ELAPSED}s elapsed)"',
      '  if [ "$REGISTERED" -ge "$EXPECTED_CHECKS" ]; then',
      '    echo "All expected checks are now registered."',
      '    break',
      '  fi',
      '  if [ "$ELAPSED" -ge "$MAX_WAIT" ]; then',
      '    echo "ERROR: Timed out after ${MAX_WAIT}s waiting for checks to be registered"',
      '    exit 1',
      '  fi',
      '  sleep $POLL_INTERVAL',
      '  ELAPSED=$((ELAPSED + POLL_INTERVAL))',
      'done',
      '',
      '# ── Phase 2: poll until all checks complete ──────────────────────────────────',
      'echo "Polling until all sps/main/* and security checks complete..."',
      'while true; do',
      '  STATUSES=$(fetch_statuses)',
      '  PENDING=$(echo "$STATUSES" | python3 -c "import sys,json; d=json.load(sys.stdin); seen=set(); pending=0',
      'for r in d:',
      "    c=r['context']",
      "    if not c.startswith('sps/main/') and not c.startswith('tekton/code-build/'): continue",
      '    if c in seen: continue',
      '    seen.add(c)',
      "    if r['state'] == 'pending': pending+=1",
      'print(pending)")',
      '  echo "  $PENDING checks still pending (${ELAPSED}s elapsed)"',
      '  if [ "$PENDING" -eq 0 ]; then',
      '    echo "All checks completed."',
      '    break',
      '  fi',
      '  if [ "$ELAPSED" -ge "$MAX_WAIT" ]; then',
      '    echo "ERROR: Timed out after ${MAX_WAIT}s waiting for checks to complete"',
      '    exit 1',
      '  fi',
      '  sleep $POLL_INTERVAL',
      '  ELAPSED=$((ELAPSED + POLL_INTERVAL))',
      'done',
      '',
      '# ── Phase 3: check for any failures ─────────────────────────────────────────',
      'echo ""',
      'echo "=== Final Status Check ==="',
      'STATUSES=$(fetch_statuses)',
      'FAILED_CHECKS=$(echo "$STATUSES" | python3 -c "import sys,json; d=json.load(sys.stdin); seen=set(); failed=[]',
      'for r in d:',
      "    c=r['context']",
      "    if not c.startswith('sps/main/'): continue",
      '    if c in seen: continue',
      '    seen.add(c)',
      "    if r['state'] == 'failure': failed.append(c)",
      "print('\\n'.join(failed))\")",
      'FINAL_EXIT=0',
      'if [ -n "$FAILED_CHECKS" ]; then',
      '  echo "❌ The following main pipeline checks failed:"',
      '  echo "$FAILED_CHECKS" | sed \'s/^/  /\'',
      '  FINAL_EXIT=1',
      'else',
      '  echo "✅ All sps/main/* checks passed"',
      'fi',
      '',
      '# ── Post tekton/devsecops commit status to GitHub ────────────────────────────',
      'node_version="${node_version:-$(get_env node-version "$(get_env NODE_VERSION "")")}"',
      'if [ "$FINAL_EXIT" -eq 0 ]; then',
      '  DEVSECOPS_STATE="success"',
      '  DEVSECOPS_DESC="All main pipeline checks passed"',
      'else',
      '  DEVSECOPS_STATE="failure"',
      '  DEVSECOPS_DESC="One or more main pipeline checks failed"',
      'fi',
      'echo "Posting tekton/devsecops status: $DEVSECOPS_STATE"'
    ];

    const mainVerifyScript = [
      ...mainVerifyScriptLines,
      'CURL_RESPONSE=$(curl -s -w "\\n%{http_code}" \\',
      '  -X POST "https://api.github.com/repos/$REPO/statuses/$GIT_COMMIT" \\',
      '  -H "Authorization: Bearer $GH_TOKEN" \\',
      '  -H "Accept: application/vnd.github+json" \\',
      '  -H "Content-Type: application/json" \\',
      '  -d "{\\"state\\":\\"$DEVSECOPS_STATE\\",\\"target_url\\":\\"$PIPELINE_RUN_URL\\",\\"description\\":\\"$DEVSECOPS_DESC\\",\\"context\\":\\"tekton/devsecops\\"}")',
      'CURL_HTTP=$(echo "$CURL_RESPONSE" | tail -1)',
      'CURL_BODY=$(echo "$CURL_RESPONSE" | sed \'$d\')',
      'if [ "$CURL_HTTP" = "201" ]; then',
      '  echo "tekton/devsecops status posted: $DEVSECOPS_STATE"',
      'else',
      '  echo "WARNING: Failed to post tekton/devsecops status (non-fatal). HTTP $CURL_HTTP: $CURL_BODY"',
      'fi',
      '',
      'exit $FINAL_EXIT'
    ].join('\n');

    const manualVerifyScript = [
      ...mainVerifyScriptLines,
      'CURL_RESPONSE=$(curl -s -w "\\n%{http_code}" \\',
      '  -X POST "https://api.github.com/repos/$REPO/statuses/$GIT_COMMIT" \\',
      '  -H "Authorization: Bearer $GH_TOKEN" \\',
      '  -H "Accept: application/vnd.github+json" \\',
      '  -H "Content-Type: application/json" \\',
      '  -d "{\\"state\\":\\"$DEVSECOPS_STATE\\",\\"target_url\\":\\"$PIPELINE_RUN_URL\\",\\"description\\":\\"$DEVSECOPS_DESC\\",\\"context\\":\\"tekton/devsecops\\"}")',
      'CURL_HTTP=$(echo "$CURL_RESPONSE" | tail -1)',
      'CURL_BODY=$(echo "$CURL_RESPONSE" | sed \'$d\')',
      'if [ "$CURL_HTTP" = "201" ]; then',
      '  echo "tekton/devsecops status posted: $DEVSECOPS_STATE"',
      'else',
      '  echo "WARNING: Failed to post tekton/devsecops status (non-fatal). HTTP $CURL_HTTP: $CURL_BODY"',
      'fi',
      '',
      'exit $FINAL_EXIT'
    ].join('\n');

    // Same aggregation as the main verify, but over the sps/contribution/* statuses. The result is reported as the
    // unit test checks that a fork PR requires, because the PR pipelines do not run for forks.
    const contributionVerifyScript = [
      ...mainVerifyScriptLines.flatMap(line => {
        const replaced = line.replace(/sps\/main\//g, 'sps/contribution/').replace(/main pipeline/g, 'contribution pipeline').replace('Posting tekton/devsecops status', 'Posting unit test status');
        if (!line.startsWith('GIT_COMMIT=')) return [replaced];
        // the verify stage may not see commit-id; fall back to the commit of the cloned app repo
        return [replaced, 'if [ -z "$GIT_COMMIT" ]; then GIT_COMMIT="$(load_repo app-repo commit 2>/dev/null || true)"; fi'];
      }),
      'for CONTEXT in tekton/pr-code-checks/code-unit-tests tekton/pr-code-checks-verify/code-unit-tests; do',
      '  HTTP=$(curl -s -o /dev/null -w "%{http_code}" \\',
      '    -X POST "https://api.github.com/repos/$REPO/statuses/$GIT_COMMIT" \\',
      '    -H "Authorization: Bearer $GH_TOKEN" \\',
      '    -H "Accept: application/vnd.github+json" \\',
      '    -H "Content-Type: application/json" \\',
      '    -d "{\\"state\\":\\"$DEVSECOPS_STATE\\",\\"target_url\\":\\"$PIPELINE_RUN_URL\\",\\"description\\":\\"$DEVSECOPS_DESC\\",\\"context\\":\\"$CONTEXT\\"}")',
      '  echo "Reported $CONTEXT as $DEVSECOPS_STATE (HTTP $HTTP)."',
      'done',
      '',
      'exit $FINAL_EXIT'
    ].join('\n');

    const mainVerifyConfig = {
      version: '2',
      tasks: {
        'code-build': {
          steps: [
            { name: 'peer-review', when: 'false' },
            { name: 'detect-secrets', when: 'false' },
            { name: 'compliance-checks', when: 'false' },
            { name: 'unit-test', image: NODE_IMAGE, script: '#!/usr/bin/env bash\necho "verify starting..."' },
            { name: 'sign-artifact', when: 'false' },
            { name: 'build-artifact', when: 'false' },
            { name: 'scan-artifact', when: 'false' }
          ]
        },
        'code-pr-finish': { when: 'false' },
        'code-ci-finish': { when: 'false' },
        'deploy-checks': { when: false },
        'deploy-release': { when: false },
        'code-build-verify': {
          from: 'code-build',
          displayName: 'verify',
          runtimeClassName: 'large',
          steps: [
            { name: 'peer-review', when: 'false' },
            { name: 'detect-secrets', when: 'false' },
            { name: 'compliance-checks', when: 'false' },
            { name: 'unit-test', displayName: 'verify', image: NODE_IMAGE, script: mainVerifyScript },
            { name: 'sign-artifact', when: 'false' },
            { name: 'build-artifact', when: 'false' },
            { name: 'scan-artifact', when: 'false' }
          ]
        },
        'sonar-analysis': { when: 'false' }
      }
    };
    const mainOutput = yaml.dump(mainVerifyConfig, { lineWidth: -1, quotingType: "'", forceQuotes: false });
    if (MODE === 'all' || MODE === 'main') {
      const mainPath = path.join(spsDir, 'main', 'pipeline-config-verify.yaml');
      fs.writeFileSync(mainPath, mainOutput);
      console.log(`Written: ${mainPath}`);
    }
    if (MODE === 'all' || MODE === 'manual') {
      const manualVerifyConfig = JSON.parse(JSON.stringify(mainVerifyConfig));
      manualVerifyConfig.tasks['code-build-verify'].steps = manualVerifyConfig.tasks['code-build-verify'].steps.map(s =>
        s.name === 'unit-test' ? { ...s, script: manualVerifyScript } : s
      );
      const manualOutput = yaml.dump(manualVerifyConfig, { lineWidth: -1, quotingType: "'", forceQuotes: false });
      const manualPath = path.join(spsDir, 'manual', 'pipeline-config-verify.yaml');
      fs.writeFileSync(manualPath, manualOutput);
      console.log(`Written: ${manualPath}`);
    }
    if (MODE === 'all' || MODE === 'contribution') {
      const contributionVerifyConfig = toContributionConfig(mainVerifyConfig);
      contributionVerifyConfig.tasks['code-build-verify'].steps = contributionVerifyConfig.tasks[
        'code-build-verify'
      ].steps.map(s => (s.name === 'unit-test' ? { ...s, script: contributionVerifyScript } : s));
      fs.mkdirSync(path.join(spsDir, 'contribution'), { recursive: true });
      const contributionPath = path.join(spsDir, 'contribution', 'pipeline-config-verify.yaml');
      fs.writeFileSync(
        contributionPath,
        yaml.dump(contributionVerifyConfig, { lineWidth: -1, quotingType: "'", forceQuotes: false })
      );
      console.log(`Written: ${contributionPath}`);
    }
  } else if (t === 'upload-currency-report') {
    const mainConfig = {
      version: '2',
      tasks: {
        'code-build': {
          runtimeClassName: 'large',
          steps: [
            { name: 'peer-review', when: 'false' },
            { name: 'detect-secrets', when: 'false' },
            { name: 'compliance-checks', when: 'false' },
            { name: 'unit-test', when: 'false' },
            { name: 'sign-artifact', when: 'false' },
            { name: 'build-artifact', when: 'false' },
            { name: 'scan-artifact', when: 'false' }
          ]
        },
        'code-pr-finish': { when: 'false' },
        'code-ci-finish': { when: 'false' },
        'deploy-checks': { when: false },
        'deploy-release': { when: false },
        'code-build-upload-currency-report': buildUploadCurrencyReportTask()
      }
    };
    const spsDir = path.join(__dirname, '..');
    const output = yaml.dump(mainConfig, { lineWidth: -1, quotingType: "'", forceQuotes: false });
    if (MODE === 'all' || MODE === 'main') {
      const mainPath = path.join(spsDir, 'main', 'pipeline-config-upload-currency-report.yaml');
      fs.writeFileSync(mainPath, output);
      console.log(`Written: ${mainPath}`);
    }
  } else if (SIMPLE_TARGETS[t]) {
    const { script, displayName, needs = [], extraEnv, needsRebuild = false } = SIMPLE_TARGETS[t];
    const fanOutTasks = {
      [`pr-code-checks-${t}`]: buildSimpleTask(t, displayName, script, needs, extraEnv, false, needsRebuild)
    };
    const prConfig = baseConfig(fanOutTasks);
    writeConfig(t, prConfig, toMainConfig(prConfig), toManualConfig(prConfig));
  } else {
    console.error(`Unknown target: ${t}`);
    process.exit(1);
  }
}

const targets = TARGET ? [TARGET] : ALL_TARGETS;
for (const t of targets) generateOne(t);
