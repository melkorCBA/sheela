#!/usr/bin/env node
// kt2qa — full session runner.
// Finds Chrome, opens it to the extension's launcher page (which auto-opens the
// side panel), waits for the user to complete the session, then outputs the
// session data as TOON to stdout and exits.
//
// Usage:
//   node kt2qa/scripts/run-session.js [--timeout <seconds>]
//
// stdout  → session in TOON format (pipe to agent)
// stderr  → progress messages
//
// Optional flags:
//   --output <path>   Also write TOON to this file (for sub-agent / parallel use)
//   --label  <name>   Human label printed in the completion notice (e.g. "checkout-flow")

import { spawn, execSync } from 'child_process';
import { encode }          from '@toon-format/toon';
import fs                  from 'fs';
import path                from 'path';
import os                  from 'os';
import { fileURLToPath }   from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const argv    = process.argv.slice(2);
const timeout = parseInt(argv[argv.indexOf('--timeout') + 1] || '600', 10) * 1000;
const outFlag = argv.indexOf('--output');
const outPath = outFlag >= 0 ? path.resolve(argv[outFlag + 1]) : null;
const labelFlag = argv.indexOf('--label');
const label  = labelFlag >= 0 ? argv[labelFlag + 1] : null;

const EXT_PATH  = path.resolve(__dirname, '../../extensions/kt-recorder-ext');
const DOWNLOADS = path.join(os.homedir(), 'Downloads');
const FILE_RE   = /^kt_session_data.*\.json$/;

// ── Find Chrome ────────────────────────────────────────────────────────────

function findChrome() {
  const candidates = [
    path.join(os.homedir(), 'AppData', 'Local', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  try {
    const found = execSync('where chrome', { encoding: 'utf8' }).trim().split('\n')[0];
    if (found && fs.existsSync(found)) return found;
  } catch {}
  return null;
}

// ── Find extension ID from Chrome's stored preferences ────────────────────

function findExtensionId() {
  // Chrome stores unpacked (developer) extensions in Secure Preferences, not Preferences.
  // We check both to be safe.
  const chromeDir = path.join(os.homedir(), 'AppData', 'Local', 'Google', 'Chrome', 'User Data', 'Default');
  const candidates = ['Secure Preferences', 'Preferences'];
  const extNorm = EXT_PATH.replace(/\\/g, '/').toLowerCase();

  for (const fname of candidates) {
    const prefsPath = path.join(chromeDir, fname);
    if (!fs.existsSync(prefsPath)) continue;
    try {
      const prefs    = JSON.parse(fs.readFileSync(prefsPath, 'utf8'));
      const settings = prefs?.extensions?.settings || {};

      for (const [id, ext] of Object.entries(settings)) {
        const stored = (ext.path || '').replace(/\\/g, '/').toLowerCase();
        if (stored === extNorm || stored.includes(extNorm.split(':').pop())) return id;
      }
      for (const [id, ext] of Object.entries(settings)) {
        if (ext?.manifest?.name === 'KT Recorder') return id;
      }
    } catch (e) {
      process.stderr.write(`[kt2qa] Could not read ${fname}: ${e.message}\n`);
    }
  }
  return null;
}

// ── Normalize events to a uniform schema so TOON can compress efficiently ─

function normalize(data) {
  return {
    session_id:  data.session_id,
    exported_at: data.exported_at,
    events: data.events.map(e => ({
      type:       e.type,
      event:      e.event      ?? null,
      timestamp:  e.timestamp,
      testid:     e.testid     ?? null,
      aria_label: e.aria_label ?? null,
      selector:   e.selector   ?? null,
      text:       e.text       ?? null,
      snap:       e.snap       ?? null,
    })),
  };
}

// ── Watch for session file ─────────────────────────────────────────────────

function findNewFile(since) {
  try {
    for (const f of fs.readdirSync(DOWNLOADS)) {
      if (!FILE_RE.test(f)) continue;
      try {
        if (fs.statSync(path.join(DOWNLOADS, f)).mtimeMs >= since) return f;
      } catch {}
    }
  } catch {}
  return null;
}

function waitForSession(since) {
  return new Promise((resolve, reject) => {
    const deadline = since + timeout;

    function poll() {
      if (Date.now() > deadline) {
        return reject(new Error('Timed out waiting for session file.'));
      }
      const name = findNewFile(since);
      if (!name) { setTimeout(poll, 2000); return; }

      const fp   = path.join(DOWNLOADS, name);
      const size1 = tryStatSize(fp);

      setTimeout(() => {
        try {
          const size2 = tryStatSize(fp);
          if (size2 !== size1 || size2 === 0) { setTimeout(poll, 1000); return; }
          const raw  = fs.readFileSync(fp, 'utf8');
          const data = JSON.parse(raw);
          if (!data.session_id || !Array.isArray(data.events)) { setTimeout(poll, 1000); return; }
          resolve({ data, name });
        } catch (e) {
          process.stderr.write(`[kt2qa] File read error: ${e.message}\n`);
          setTimeout(poll, 2000);
        }
      }, 400);
    }

    poll();
  });
}

function tryStatSize(fp) {
  try { return fs.statSync(fp).size; } catch { return -1; }
}

// ── Main ───────────────────────────────────────────────────────────────────

const chromePath = findChrome();
if (!chromePath) {
  process.stderr.write('[kt2qa] ERROR: Chrome not found.\n');
  process.stderr.write('       Install Chrome or ensure chrome.exe is on your PATH.\n');
  process.exit(1);
}

const extId = findExtensionId();
if (!extId) {
  process.stderr.write('[kt2qa] ERROR: KT Recorder extension not found in Chrome.\n');
  process.stderr.write(`       Load it as unpacked from: ${EXT_PATH}\n`);
  process.exit(1);
}

const launcherUrl = `chrome-extension://${extId}/launcher.html`;
const since       = Date.now();

process.stderr.write(`[kt2qa] Extension: ${extId}\n`);
process.stderr.write(`[kt2qa] Launching Chrome…\n`);

spawn(chromePath, ['--new-window', launcherUrl], { detached: true, stdio: 'ignore' }).unref();

process.stderr.write(`[kt2qa] ✓ Chrome opened — side panel should appear automatically.\n`);
process.stderr.write(`[kt2qa] Run your session, then click "End & Export".\n`);
process.stderr.write(`[kt2qa] Chrome will close and results will be returned automatically.\n\n`);

try {
  const { data, name } = await waitForSession(since);
  const toon = encode(normalize(data));

  // Always write to stdout
  process.stdout.write(toon);

  // Optionally also save to a file (used by sub-agents for parallel sessions)
  if (outPath) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, toon, 'utf8');
    process.stderr.write(`[kt2qa] ✓ Saved → ${outPath}\n`);
  }

  // Structured completion line — easy for the main agent session to parse
  const tag = label ? ` (${label})` : '';
  process.stderr.write(`\n[kt2qa:done] session_id=${data.session_id} events=${data.events.length} file=${outPath || 'stdout'}${tag}\n`);
} catch (e) {
  process.stderr.write(`[kt2qa] ${e.message}\n`);
  process.exit(1);
}
