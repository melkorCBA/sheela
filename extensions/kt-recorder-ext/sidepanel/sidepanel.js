// Side Panel — session state, feed display, and export.
// Speech is handled by the offscreen document via MediaRecorder + Whisper API.

// ── State ─────────────────────────────────────────────────────────────────

const state = {
  status: 'idle',   // 'idle' | 'recording' | 'paused'
  sessionId: null,
  activeTabId: null,
  domEvents: [],
  speechEvents: [],
};

// ── DOM refs ───────────────────────────────────────────────────────────────

const btnStart      = document.getElementById('btn-start');
const btnPause      = document.getElementById('btn-pause');
const btnEnd        = document.getElementById('btn-end');
const statusBadge   = document.getElementById('status-badge');
const feedEvents    = document.getElementById('feed-events');
const feedSpeech    = document.getElementById('feed-speech');
const micBanner     = document.getElementById('mic-banner');
const apiKeyBar     = document.getElementById('api-key-bar');
const apiKeySaved   = document.getElementById('api-key-saved');
const apiKeyInput   = document.getElementById('api-key-input');
const btnSaveKey    = document.getElementById('btn-save-key');
const btnClearKey   = document.getElementById('btn-clear-key');

// ── Utilities ──────────────────────────────────────────────────────────────

function generateSessionId() {
  return `kt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function formatTime(ts) {
  const d = new Date(ts);
  return d.toTimeString().slice(0, 8);
}

function setStatus(status) {
  state.status = status;
  statusBadge.textContent =
    status === 'recording' ? 'Recording' :
    status === 'paused'    ? 'Paused' :
    'Idle';
  statusBadge.className = `badge ${status}`;
}

function scrollToBottom(el) {
  el.scrollTop = el.scrollHeight;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── API key management ─────────────────────────────────────────────────────

function showApiKeyBar() {
  apiKeyBar.classList.remove('hidden');
  apiKeySaved.classList.add('hidden');
  btnStart.disabled = true;
}

function showApiKeySaved() {
  apiKeyBar.classList.add('hidden');
  apiKeySaved.classList.remove('hidden');
  btnStart.disabled = false;
}

chrome.storage.local.get('openai_api_key', (result) => {
  if (result.openai_api_key) showApiKeySaved();
  else showApiKeyBar();
});

btnSaveKey.addEventListener('click', () => {
  const key = apiKeyInput.value.trim();
  if (!key.startsWith('sk-')) {
    apiKeyInput.style.borderColor = '#e94560';
    return;
  }
  chrome.storage.local.set({ openai_api_key: key }, () => {
    apiKeyInput.value = '';
    apiKeyInput.style.borderColor = '';
    showApiKeySaved();
  });
});

btnClearKey.addEventListener('click', () => {
  chrome.storage.local.remove('openai_api_key', showApiKeyBar);
});

// ── Mic / error banner ─────────────────────────────────────────────────────

function showMicBanner(msg) {
  micBanner.innerHTML = `<span>${escapeHtml(msg)}</span>`;
  micBanner.classList.remove('hidden');
}

function showMicPermissionBanner() {
  const settingsUrl = `chrome://settings/content/siteDetails?site=chrome-extension://${chrome.runtime.id}`;
  micBanner.innerHTML =
    `<span style="flex:1">Mic blocked. Open this URL, set Microphone → Allow, then try again:</span>` +
    `<button id="btn-copy-url" style="flex:none;margin-left:8px">Copy URL</button>`;
  micBanner.classList.remove('hidden');
  document.getElementById('btn-copy-url').addEventListener('click', () => {
    navigator.clipboard.writeText(settingsUrl).then(() => {
      document.getElementById('btn-copy-url').textContent = 'Copied!';
    });
  });
}

function hideMicBanner() {
  micBanner.classList.add('hidden');
}

// ── Feed rendering ─────────────────────────────────────────────────────────

let diagEl = null;

function setDiag(msg) {
  if (!diagEl) {
    diagEl = document.createElement('div');
    diagEl.style.cssText =
      'font-size:11px;color:#667;padding:4px 10px;font-style:italic;flex-shrink:0;';
    feedSpeech.parentElement.appendChild(diagEl);
  }
  diagEl.textContent = msg;
}

function appendEventItem(domEvent) {
  const item = document.createElement('div');
  item.className = `feed-item ${domEvent.event}`;

  const primary = domEvent.testid
    ? `[data-testid="${domEvent.testid}"]`
    : domEvent.aria_label
    ? `[aria-label="${domEvent.aria_label}"]`
    : domEvent.selector;

  item.innerHTML =
    `<span class="time">${formatTime(domEvent.timestamp)}</span>` +
    `<span class="label ${domEvent.event}">${domEvent.event}</span>` +
    `<span class="detail">${escapeHtml(primary)}</span>`;

  feedEvents.appendChild(item);
  scrollToBottom(feedEvents);
}

function appendSpeechItem(speechEvent) {
  const item = document.createElement('div');
  item.className = 'feed-item speech';

  item.innerHTML =
    `<span class="time">${formatTime(speechEvent.timestamp)}</span>` +
    `<span class="label speech">speech</span>` +
    `<span class="detail">${escapeHtml(speechEvent.text)}</span>`;

  feedSpeech.appendChild(item);
  scrollToBottom(feedSpeech);
}

// ── Offscreen / speech commands ────────────────────────────────────────────

function sendSpeechCommand(type) {
  if (type === 'START_SPEECH') {
    chrome.storage.local.get('openai_api_key', (stored) => {
      const key = stored.openai_api_key;
      if (!key) { showApiKeyBar(); setDiag('API key required'); return; }
      chrome.runtime.sendMessage({ type, apiKey: key }).catch(() => {});
    });
  } else {
    chrome.runtime.sendMessage({ type }).catch(() => {});
  }
}

function ensureOffscreen() {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: 'ENSURE_OFFSCREEN' }, (resp) => {
      if (chrome.runtime.lastError || !resp?.ok) {
        setDiag(`Offscreen error: ${chrome.runtime.lastError?.message || resp?.error}`);
        resolve(false);
        return;
      }
      // Background SW only responds after offscreen is ready, so we're good to go.
      resolve(true);
    });
  });
}

// ── Tab helpers ────────────────────────────────────────────────────────────

function getActiveTab(callback) {
  chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
    if (tabs && tabs[0]) { callback(tabs[0]); return; }
    chrome.tabs.query({ active: true }, (tabs2) => {
      if (tabs2 && tabs2[0]) callback(tabs2[0]);
      else setDiag('Could not find active tab');
    });
  });
}

// ── Message listener ───────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === 'DOM_EVENT') {
    if (state.status !== 'recording') return;
    state.domEvents.push({ type: 'dom', ...message.payload });
    appendEventItem(message.payload);
    return;
  }

  if (message.type === 'SPEECH_STATUS') {
    const labels = {
      listening:    'Listening...',
      transcribing: 'Transcribing chunk...',
      stopped:      '',
    };
    setDiag(labels[message.status] ?? message.status);
    return;
  }

  if (message.type === 'SPEECH_RESULT') {
    if (state.status !== 'recording') return;
    if (!message.transcript) return;
    hideMicBanner();
    const speechEvent = { type: 'speech', timestamp: message.timestamp, text: message.transcript };
    state.speechEvents.push(speechEvent);
    appendSpeechItem(speechEvent);
    // Attach a DOM snapshot from the active tab (fire-and-forget, non-blocking)
    if (state.activeTabId) {
      chrome.tabs.sendMessage(state.activeTabId, { type: 'CAPTURE_SNAPSHOT' }, (resp) => {
        if (!chrome.runtime.lastError && resp?.ok) speechEvent.snap = resp.snapshot;
      });
    }
    return;
  }

  if (message.type === 'SPEECH_ERROR') {
    if (message.error === 'no-api-key') {
      showApiKeyBar();
      setDiag('API key required — enter it above');
      // Roll back to idle
      setStatus('idle');
      btnStart.disabled = false;
      btnPause.disabled = true;
      btnEnd.disabled   = true;
    } else if (message.error === 'not-allowed' || message.error.startsWith('mic-denied')) {
      showMicPermissionBanner();
    } else {
      setDiag(`Error: ${message.error}`);
    }
  }
});

// ── Session controls ───────────────────────────────────────────────────────

btnStart.addEventListener('click', () => {
  getActiveTab(async (tab) => {
    state.activeTabId = tab.id;
    state.sessionId   = generateSessionId();
    state.domEvents   = [];
    state.speechEvents = [];
    feedEvents.innerHTML = '';
    feedSpeech.innerHTML = '';
    hideMicBanner();

    setStatus('recording');
    btnStart.disabled = true;
    btnPause.disabled = false;
    btnEnd.disabled   = false;
    btnPause.textContent = 'Pause';

    setDiag('Starting...');
    const ready = await ensureOffscreen();
    if (!ready) return;
    sendSpeechCommand('START_SPEECH');
  });
});

btnPause.addEventListener('click', () => {
  if (state.status === 'recording') {
    setStatus('paused');
    btnPause.textContent = 'Resume';
    sendSpeechCommand('PAUSE_SPEECH');
  } else if (state.status === 'paused') {
    setStatus('recording');
    btnPause.textContent = 'Pause';
    sendSpeechCommand('RESUME_SPEECH');
  }
});

btnEnd.addEventListener('click', () => {
  sendSpeechCommand('STOP_SPEECH');
  chrome.runtime.sendMessage({ type: 'CLOSE_OFFSCREEN' }).catch(() => {});
  setStatus('idle');
  btnStart.disabled = false;
  btnPause.disabled = true;
  btnEnd.disabled   = true;
  btnPause.textContent = 'Pause';
  setDiag('');
  exportSession();
});

// ── Export ─────────────────────────────────────────────────────────────────

function exportSession() {
  const allEvents = [...state.domEvents, ...state.speechEvents].sort(
    (a, b) => a.timestamp - b.timestamp
  );

  const payload = {
    session_id:   state.sessionId,
    exported_at:  new Date().toISOString(),
    events:       allEvents,
  };

  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);

  chrome.downloads.download(
    { url, filename: 'kt_session_data.json', saveAs: false, conflictAction: 'uniquify' },
    (downloadId) => {
      URL.revokeObjectURL(url);
      if (chrome.runtime.lastError) {
        console.error('KT Recorder: Export failed —', chrome.runtime.lastError.message);
      } else {
        console.log(`KT Recorder: Session exported (download id ${downloadId})`);
        // When launched by the kt2qa skill, close this Chrome window automatically.
        chrome.storage.session.get('kt2qa_autoclose', (r) => {
          if (r.kt2qa_autoclose) {
            setTimeout(() => {
              chrome.windows.getCurrent((win) => chrome.windows.remove(win.id));
            }, 600); // brief pause so the download can register before the window closes
          }
        });
      }
    }
  );
}
