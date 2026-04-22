#!/usr/bin/env node
// Manual fallback — use when Chrome is already open.
// Waits for a new kt_session_data*.json in Downloads and outputs TOON to stdout.
//
// Usage:
//   node kt2qa/scripts/wait-session.js --since <ms-epoch> [--timeout <seconds>]

import { encode }        from '@toon-format/toon';
import fs                from 'fs';
import path              from 'path';
import os                from 'os';

const argv    = process.argv.slice(2);
function arg(flag, fallback) {
  const i = argv.indexOf(flag);
  return i >= 0 ? argv[i + 1] : fallback;
}

const since   = parseInt(arg('--since',   Date.now()), 10);
const timeout = parseInt(arg('--timeout', '600'),      10) * 1000;

const DOWNLOADS = path.join(os.homedir(), 'Downloads');
const FILE_RE   = /^kt_session_data.*\.json$/;

process.stderr.write(`[kt2qa] Watching: ${DOWNLOADS}\n`);
process.stderr.write(`[kt2qa] Waiting for "End & Export" click in KT Recorder…\n\n`);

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

const deadline = Date.now() + timeout;

function poll() {
  if (Date.now() > deadline) {
    process.stderr.write('[kt2qa] Timed out.\n');
    process.exit(1);
  }

  try {
    for (const f of fs.readdirSync(DOWNLOADS)) {
      if (!FILE_RE.test(f)) continue;
      const fp = path.join(DOWNLOADS, f);
      try {
        if (fs.statSync(fp).mtimeMs < since) continue;
      } catch { continue; }

      const sz1 = fs.statSync(fp).size;
      setTimeout(() => {
        try {
          const sz2 = fs.statSync(fp).size;
          if (sz2 !== sz1 || sz2 === 0) { setTimeout(poll, 1000); return; }
          const data = JSON.parse(fs.readFileSync(fp, 'utf8'));
          if (!data.session_id || !Array.isArray(data.events)) { setTimeout(poll, 1000); return; }
          process.stderr.write(`[kt2qa] ✓ ${f} — ${data.events.length} events\n\n`);
          process.stdout.write(encode(normalize(data)));
          process.exit(0);
        } catch (e) {
          process.stderr.write(`[kt2qa] Read error: ${e.message}\n`);
          setTimeout(poll, 2000);
        }
      }, 400);
      return;
    }
  } catch (e) {
    process.stderr.write(`[kt2qa] Downloads error: ${e.message}\n`);
  }

  setTimeout(poll, 2000);
}

poll();
