#!/usr/bin/env node
/**
 * explore.js
 * Launches a browser, navigates to a URL, and dumps a structured DOM summary
 * for Claude to analyse against the current test plan step.
 *
 * Usage:
 *   node explore.js --url <url> [--auth <path>] [--save-auth]
 *
 * Outputs JSON to stdout.
 */

import { chromium } from 'playwright';
import { existsSync, writeFileSync } from 'fs';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    url:        { type: 'string' },
    auth:       { type: 'string', default: 'auth.json' },
    'save-auth':{ type: 'boolean', default: false },
  },
  strict: false,
});

if (!values.url) {
  console.error('Usage: node explore.js --url <url> [--auth <path>] [--save-auth]');
  process.exit(1);
}

const browser = await chromium.launch({ headless: true });

const contextOptions = {};
if (existsSync(values.auth)) {
  contextOptions.storageState = values.auth;
}

const context = await browser.newContext(contextOptions);
const page    = await context.newPage();

await page.goto(values.url, { waitUntil: 'domcontentloaded', timeout: 30_000 });

// Optional: save auth state after navigation (e.g. after a login action)
if (values['save-auth']) {
  await context.storageState({ path: values.auth });
}

const snapshot = await page.evaluate(() => {
  const truncate = (str, max = 120) => (str ?? '').trim().slice(0, max);

  const attr  = (el, name) => el.getAttribute(name) ?? undefined;
  const testId = el => attr(el, 'data-testid');
  const visible = el => el.offsetParent !== null || el.tagName === 'BODY';

  // ── data-testid elements ───────────────────────────────────────────────
  const testIds = [...document.querySelectorAll('[data-testid]')].map(el => ({
    testId:  testId(el),
    tag:     el.tagName.toLowerCase(),
    role:    attr(el, 'role'),
    text:    truncate(el.textContent),
    visible: visible(el),
  }));

  // ── buttons ────────────────────────────────────────────────────────────
  const buttons = [...document.querySelectorAll('button, [role="button"], input[type="submit"]')].map(el => ({
    tag:       el.tagName.toLowerCase(),
    text:      truncate(el.textContent || attr(el, 'value')),
    ariaLabel: attr(el, 'aria-label'),
    type:      attr(el, 'type'),
    disabled:  el.disabled || undefined,
    testId:    testId(el),
    visible:   visible(el),
  }));

  // ── links ──────────────────────────────────────────────────────────────
  const links = [...document.querySelectorAll('a[href]')].map(el => ({
    text:   truncate(el.textContent),
    href:   attr(el, 'href'),
    testId: testId(el),
  }));

  // ── form fields ────────────────────────────────────────────────────────
  const fields = [...document.querySelectorAll('input:not([type="hidden"]), select, textarea')].map(el => {
    const label = el.id
      ? document.querySelector(`label[for="${el.id}"]`)?.textContent
      : undefined;
    return {
      tag:         el.tagName.toLowerCase(),
      type:        attr(el, 'type') || el.tagName.toLowerCase(),
      name:        attr(el, 'name'),
      id:          attr(el, 'id'),
      placeholder: attr(el, 'placeholder'),
      ariaLabel:   attr(el, 'aria-label'),
      labelText:   truncate(label),
      testId:      testId(el),
      visible:     visible(el),
    };
  });

  // ── headings ───────────────────────────────────────────────────────────
  const headings = [...document.querySelectorAll('h1,h2,h3')].map(el => ({
    level: el.tagName.toLowerCase(),
    text:  truncate(el.textContent),
  }));

  return {
    url:      window.location.href,
    title:    document.title,
    headings,
    testIds,
    buttons,
    links,
    fields,
  };
});

console.log(JSON.stringify(snapshot, null, 2));

await browser.close();
