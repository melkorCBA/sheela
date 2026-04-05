#!/usr/bin/env node
/**
 * record.js
 * Appends a single Playwright action (wrapped in test.step) to the test file
 * created by init.js.
 *
 * Usage:
 *   node record.js --test-id <id> --step "<description>" --action "<playwright code>"
 *
 * Example:
 *   node record.js \
 *     --test-id AD-002 \
 *     --step "Navigate to /admin/inventory" \
 *     --action "await page.goto('/admin/inventory');"
 */

import { readFileSync, writeFileSync } from 'fs';
import { parseArgs } from 'node:util';
import { join } from 'path';

const { values } = parseArgs({
  options: {
    'test-id': { type: 'string' },
    step:      { type: 'string' },
    action:    { type: 'string' },
  },
  strict: false,
});

if (!values['test-id'] || !values.action) {
  console.error('Usage: node record.js --test-id <id> --step "<desc>" --action "<code>"');
  process.exit(1);
}

const testFile = join(process.cwd(), 'tests', `${values['test-id']}.spec.js`);
const MARKER   = '  // __ACTIONS_END__';

let content = readFileSync(testFile, 'utf-8');

if (!content.includes(MARKER)) {
  console.error(`Marker "${MARKER}" not found in ${testFile}. Was it created with init.js?`);
  process.exit(1);
}

const stepLabel = values.step ?? values.action;
const block     = `  await test.step(${JSON.stringify(stepLabel)}, async () => {\n    ${values.action}\n  });\n`;

content = content.replace(MARKER, block + MARKER);
writeFileSync(testFile, content, 'utf-8');

console.log(`Recorded step: ${stepLabel}`);
