#!/usr/bin/env node
/**
 * init.js
 * Creates a new, empty Playwright test file for a given test ID.
 * Must be called once before any record.js calls.
 *
 * Usage:
 *   node init.js --test-id <id> --name "<test description>"
 *
 * Output: tests/<test-id>.spec.js
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { parseArgs } from 'node:util';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const { values } = parseArgs({
  options: {
    'test-id': { type: 'string' },
    name:      { type: 'string', default: 'Untitled test' },
  },
  strict: false,
});

if (!values['test-id']) {
  console.error('Usage: node init.js --test-id <id> --name "<description>"');
  process.exit(1);
}

const testId   = values['test-id'];
const testName = values.name;
const outDir   = join(process.cwd(), 'tests');
const outFile  = join(outDir, `${testId}.spec.js`);

if (existsSync(outFile)) {
  console.error(`Test file already exists: ${outFile}`);
  console.error('Delete it first if you want to re-discover.');
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });

const template = readFileSync(join(__dirname, '..', 'assets', 'test-template.js'), 'utf-8')
  .replace('__TEST_ID__', testId)
  .replace('__TEST_NAME__', testName);

writeFileSync(outFile, template, 'utf-8');
console.log(`Created: ${outFile}`);
