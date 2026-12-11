/*
 * (c) Copyright IBM Corp. 2026
 */

'use strict';

/**
 * Report at the end of a run: one static HTML page with a tab per spec (platform x Node.js version matrix and one row
 * per system with the reason why it is red). The tabs are pure CSS. The page is written to the temp directory and
 * opened in the browser.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const PASS = '✅';
const RED = '❌';
const NEUTRAL = '⚪';
const UNAVAILABLE = '🚫';
const OS_NAMES = { win32: 'windows', darwin: 'macos', os390: 'z/os', aix: 'aix' };

function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}

function nodeMajorOf(system, row) {
  if (row.result && row.result.node) {
    return Number(row.result.node.replace(/^v/, '').split('.')[0]);
  }
  const tag = (system.tags || []).find(t => /^node\d+$/.test(t));
  return tag ? Number(tag.substring('node'.length)) : null;
}

// Operating system and CPU architecture, as in the Instana support table.
function platformLabel(system) {
  if (system.platform) {
    return system.platform.replace('amd64', 'x64');
  }
  const name = system.id.startsWith('ibmi') ? 'ibm i' : OS_NAMES[system.os] || system.os;
  return `${name}/${system.arch}`;
}

// A result means the command ran on the system. Without result the system either only got a static check or could not
// be started (missing Docker platform, VM not available).
function execution(system, row) {
  if (row.result) return 'executed';
  return system.container === false ? 'static check' : 'not started';
}

// OK is green, NOT RUN (nothing was checked, so nothing failed) is neutral, everything else is red.
function icon(status, run) {
  if (status === 'OK') return PASS;
  if (status === 'NOT RUN') return NEUTRAL;
  return run === 'not started' ? UNAVAILABLE : RED;
}

function nodeLabel(major) {
  return major === null ? '?' : String(major);
}

function shorten(problem) {
  return problem.replace(/ \(at .*\)$/, '');
}

const STYLE = `
  body { font: 14px/1.6 -apple-system, "Segoe UI", system-ui, sans-serif; color: #1f2328; margin: 0; background: #fff; }
  main { max-width: 1100px; margin: 0 auto; padding: 32px 24px; }
  h1 { font-size: 22px; margin: 0 0 16px; }
  .tabs > input { position: absolute; opacity: 0; pointer-events: none; }
  .tabs .labels label { display: inline-block; padding: 8px 16px; border: 1px solid #e5e7eb; border-bottom: 0; }
  .tabs .labels label { cursor: pointer; border-radius: 6px 6px 0 0; margin-right: 4px; }
  .tabs .labels label { background: #f7f8fa; color: #57606a; }
  .tabs .labels .badge { margin-left: 6px; }
  .tabs .panel { display: none; border-top: 1px solid #e5e7eb; }
  h2 { font-size: 16px; margin: 32px 0 8px; }
  .muted { color: #57606a; }
  .totals { display: flex; gap: 12px; margin: 16px 0; flex-wrap: wrap; }
  .totals div { background: #f7f8fa; border: 1px solid #e5e7eb; border-radius: 6px; padding: 8px 14px; }
  .totals b { font-size: 18px; display: block; }
  table { border-collapse: collapse; width: 100%; margin: 8px 0; }
  th, td { text-align: left; padding: 6px 10px; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
  th { background: #f7f8fa; font-weight: 600; }
  td.cell { text-align: center; }
  td.green { background: #e6f6ea; }
  td.red { background: #fdecec; }
  td.neutral { background: #f0f1f3; }
  td.unavailable { background: #fff4e5; }
  td.red.skipped { background: #fff4e5; }
  .tag { font-size: 12px; border: 1px solid #e5e7eb; border-radius: 10px; padding: 0 8px; white-space: nowrap; }
  code { font-size: 12px; }
  footer { margin-top: 40px; padding-top: 12px; border-top: 1px solid #e5e7eb; text-align: center; font-size: 12px; }
  footer { color: #57606a; }
`;

function buildSection({ spec, source, systems, rows }) {
  const entries = systems.map((system, i) => ({
    system,
    row: rows[i],
    major: nodeMajorOf(system, rows[i]),
    run: execution(system, rows[i])
  }));
  const countStatus = status => entries.filter(e => e.row.status === status).length;
  const ok = countStatus('OK');
  const notRun = countStatus('NOT RUN');
  const unavailable = entries.filter(e => e.run === 'not started').length;
  const red = entries.length - ok - notRun - unavailable;
  const redByRun = run => entries.filter(e => e.run === run && !['OK', 'NOT RUN'].includes(e.row.status)).length;

  const majors = [...new Set(entries.map(e => e.major).filter(m => m !== null))].sort((a, b) => a - b);
  const labels = [...new Set(entries.map(e => platformLabel(e.system)))];

  const matrixCell = (label, major) => {
    const found = entries.filter(e => platformLabel(e.system) === label && e.major === major);
    if (!found.length) return '<td class="cell muted">-</td>';
    const statuses = found.map(e => e.row.status);
    let state = 'neutral';
    if (found.some(e => e.run === 'not started')) {
      state = 'unavailable';
    } else if (statuses.some(st => !['OK', 'NOT RUN'].includes(st))) {
      state = 'red';
    } else if (statuses.every(st => st === 'OK')) {
      state = 'green';
    }
    const skipped = found.some(e => e.run !== 'executed');
    const title = found.map(e => `${e.system.id}: ${e.row.status}, ${e.run}`).join('\n');
    const symbol = { green: PASS, red: RED, neutral: NEUTRAL, unavailable: UNAVAILABLE }[state];
    return `<td class="cell ${state}${skipped ? ' skipped' : ''}" title="${escapeHtml(title)}">${symbol}${
      skipped ? '<sup>*</sup>' : ''
    }</td>`;
  };

  const matrix = labels
    .map(l => `<tr><td>${escapeHtml(l)}</td>${majors.map(m => matrixCell(l, m)).join('')}</tr>`)
    .join('\n');

  const details = entries
    .map(({ system, row, major, run }) => {
      const node = row.result ? row.result.node : nodeLabel(major);
      return `<tr>
        <td>${icon(row.status, run)}</td>
        <td><code>${escapeHtml(system.id)}</code></td>
        <td>${escapeHtml(platformLabel(system))}</td>
        <td>${escapeHtml(node)}</td>
        <td><span class="tag">${escapeHtml(run)}</span></td>
        <td>${escapeHtml(row.status)}</td>
        <td>${escapeHtml(row.result ? spec.summarize(row.result) : '')}</td>
        <td>${row.problems.map(p => escapeHtml(shorten(p))).join('<br>')}</td>
      </tr>`;
    })
    .join('\n');

  return `<div class="muted">Branch: ${escapeHtml(source)}</div>

  <div class="totals">
    <div><b>${PASS} ${ok}</b>passed</div>
    <div><b>${RED} ${red}</b>red</div>
    <div><b>${NEUTRAL} ${notRun}</b>not run</div>
    <div><b>${redByRun('executed')}</b>executed, red</div>
    <div><b>${redByRun('static check')}</b>static check, red</div>
    <div><b>${UNAVAILABLE} ${unavailable}</b>could not be started</div>
  </div>

  <table>
    <tr><th>Platform</th>${majors.map(m => `<th class="cell">Node ${m}</th>`).join('')}</tr>
    ${matrix}
  </table>
  <div class="muted">
    ${UNAVAILABLE} could not be started (image or platform not available, VM missing) &nbsp;
    ${NEUTRAL} not run &nbsp; <sup>*</sup> not executed (static check only)
  </div>

  <h2>Details</h2>
  <table>
    <tr>
      <th></th><th>System</th><th>Platform</th><th>Node</th><th>Run</th><th>Status</th><th>Observed</th><th>Reason</th>
    </tr>
    ${details}
  </table>`;
}

function tabTitle(spec) {
  return spec.title || spec.name;
}

function tabIcon({ rows }) {
  if (rows.some(r => !['OK', 'NOT RUN'].includes(r.status))) return RED;
  return rows.every(r => r.status === 'OK') ? PASS : NEUTRAL;
}

function buildHtml(results) {
  // Selecting the radio button of a tab shows its panel and highlights its label, without JavaScript.
  const tabStyle = results
    .map(
      (_, i) =>
        `#tab${i}:checked ~ .panels #panel${i} { display: block; }\n` +
        `#tab${i}:checked ~ .labels label[for=tab${i}] { background: #fff; color: #1f2328; font-weight: 600; }`
    )
    .join('\n');
  const inputs = results.map((_, i) => `<input type="radio" name="tab" id="tab${i}"${i === 0 ? ' checked' : ''}>`);
  const labels = results.map(
    (r, i) => `<label for="tab${i}">${escapeHtml(tabTitle(r.spec))}<span class="badge">${tabIcon(r)}</span></label>`
  );
  const panels = results.map((r, i) => `<div class="panel" id="panel${i}">${buildSection(r)}</div>`);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>System matrix test</title>
<style>${STYLE}${tabStyle}</style>
</head>
<body>
<main>
  <h1>System matrix test</h1>
  <div class="muted">${escapeHtml(new Date().toISOString())}</div>
  <div class="tabs">
    ${inputs.join('\n    ')}
    <div class="labels">${labels.join('')}</div>
    <div class="panels">${panels.join('\n')}</div>
  </div>
</main>
<footer>Made with IBM Bob</footer>
</body>
</html>
`;
}

function openInBrowser(file) {
  const commands = {
    darwin: ['open', [file]],
    win32: ['cmd', ['/c', 'start', '""', file]]
  };
  const [cmd, args] = commands[process.platform] || ['xdg-open', [file]];
  spawnSync(cmd, args, { stdio: 'ignore' });
}

/**
 * @param {{ spec: object, source: string, systems: object[], rows: object[] }[]} results one tab per entry, rows[i]
 *   belongs to systems[i]
 * @param {boolean} open
 * @returns {string} path of the written report
 */
function writeReport(results, open) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'system-matrix-test-report-'));
  const file = path.join(dir, 'index.html');
  fs.writeFileSync(file, buildHtml(results));
  if (open) {
    openInBrowser(file);
  }
  return file;
}

module.exports = { writeReport };
