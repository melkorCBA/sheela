#!/usr/bin/env node
/**
 * run.js
 * Executes a previously discovered Playwright spec file and writes a structured
 * JSON report to results/<TEST_ID>-<timestamp>.json.
 *
 * Usage:
 *   node run.js --test-id <id> [--headed]
 *
 * The spec file is expected at: tests/<test-id>.spec.js
 * Raw playwright JSON output is written to: results/playwright-raw.json
 */

import { execSync }                          from 'child_process';
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'fs';
import { parseArgs }                         from 'node:util';
import { join }                              from 'path';

const { values } = parseArgs({
  options: {
    'test-id': { type: 'string' },
    headed:    { type: 'boolean', default: false },
  },
  strict: false,
});

if (!values['test-id']) {
  console.error('Usage: node run.js --test-id <id> [--headed]');
  process.exit(1);
}

const testId   = values['test-id'];
const headed   = values.headed;
const specFile = join('tests', `${testId}.spec.js`);

if (!existsSync(specFile)) {
  console.error(`Spec file not found: ${specFile}`);
  console.error('Run the qa-discover skill first to generate the spec.');
  process.exit(1);
}

mkdirSync('results', { recursive: true });

const timestamp  = new Date().toISOString().replace(/[:.]/g, '-');
const reportFile = join('results', `${testId}-${timestamp}.json`);
const rawOutput  = join('results', 'playwright-raw.json');

// ── Run Playwright ──────────────────────────────────────────────────────────
// Use PLAYWRIGHT_JSON_OUTPUT_NAME so the JSON report goes to a file (not stdout)
// while stdout remains human-readable list output.
const headedFlag = headed ? '--headed' : '';
// Use forward slashes — Playwright CLI treats backslashes as regex escape sequences on Windows
const specFileArg = specFile.replace(/\\/g, '/');
const cmd = `node node_modules/playwright/cli.js test ${specFileArg} ${headedFlag} --reporter=json`.trim();

let stderr = '';

try {
  execSync(cmd, {
    encoding: 'utf-8',
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: rawOutput },
  });
} catch (err) {
  stderr = err.stderr ?? '';
  // non-zero exit = test failure, not a script error — continue to parse report
}

// ── Parse Playwright JSON report ────────────────────────────────────────────
let steps = [];
let overallStatus = 'pass';
let failedStep = null;

try {
  const raw = JSON.parse(readFileSync(rawOutput, 'utf-8'));

  const specs = raw.suites?.flatMap(s => s.specs ?? []) ?? [];

  for (const spec of specs) {
    for (const test of spec.tests ?? []) {
      for (const result of test.results ?? []) {
        const resultSteps = (result.steps ?? []).map((s, i) => ({
          index:       i + 1,
          title:       s.title,
          status:      s.error ? 'fail' : 'pass',
          duration_ms: s.duration,
          reason:      s.error?.message ?? null,
        }));

        steps.push(...resultSteps);

        if (result.status !== 'passed') {
          overallStatus = 'fail';
          const firstFail = resultSteps.find(s => s.status === 'fail');
          if (firstFail && !failedStep) failedStep = firstFail.index;
        }
      }
    }
  }
} catch (parseErr) {
  // Raw JSON not available or unparseable — fall back to exit-code-based status
  overallStatus = stderr ? 'fail' : 'pass';
  steps = [];
}

// ── Build report ────────────────────────────────────────────────────────────
const report = {
  testId,
  timestamp:    new Date().toISOString(),
  phase:        'execution',
  status:       overallStatus,
  headless:     !headed,
  specFile,
  failedStep:   failedStep ?? null,
  steps,
  summary:      steps.length
    ? `${steps.filter(s => s.status === 'pass').length}/${steps.length} steps passed`
    : 'No steps recorded',
  rawError:     stderr || null,
};

writeFileSync(reportFile, JSON.stringify(report, null, 2), 'utf-8');

console.log(JSON.stringify(report, null, 2));
console.log(`\nReport written to: ${reportFile}`);

process.exit(overallStatus === 'pass' ? 0 : 1);
