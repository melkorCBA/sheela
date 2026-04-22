// Background service worker.
// Manages the offscreen document and acts as a relay between the side panel
// and the offscreen doc (port-based, the only reliable MV3 channel for this).

chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch(console.error);

// ── Offscreen document ────────────────────────────────────────────────────

let offscreenReadyResolve = null;
let offscreenPort         = null;

// Offscreen doc connects a port when it loads — store it for command delivery.
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'kt-offscreen') return;
  console.log('[KT bg] offscreen port connected');
  offscreenPort = port;

  port.onMessage.addListener((msg) => {
    console.log('[KT bg] offscreen→bg:', msg.type, msg.msg || '');
    if (msg.type === 'OFFSCREEN_READY') {
      if (offscreenReadyResolve) offscreenReadyResolve();
      return;
    }
    if (msg.type === 'LOG') return; // debug only, don't forward
    chrome.runtime.sendMessage(msg).catch(() => {});
  });

  port.onDisconnect.addListener(() => {
    console.log('[KT bg] offscreen port disconnected');
    offscreenPort = null;
  });
});

async function ensureOffscreen() {
  const exists = await chrome.offscreen.hasDocument().catch(() => false);
  console.log('[KT bg] hasDocument:', exists);
  if (exists) return { alreadyExisted: true };

  const readyPromise = new Promise((resolve) => {
    offscreenReadyResolve = resolve;
  });

  console.log('[KT bg] creating offscreen doc...');
  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: [chrome.offscreen.Reason.USER_MEDIA],
    justification: 'Microphone capture for speech recognition',
  });
  console.log('[KT bg] offscreen doc created, waiting for READY...');

  await Promise.race([
    readyPromise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('offscreen ready timeout')), 5000)
    ),
  ]);

  console.log('[KT bg] offscreen is ready');
  offscreenReadyResolve = null;
  return { alreadyExisted: false };
}

async function closeOffscreen() {
  offscreenPort = null;
  const exists = await chrome.offscreen.hasDocument().catch(() => false);
  if (exists) await chrome.offscreen.closeDocument().catch(() => {});
}

// ── Message listener ──────────────────────────────────────────────────────

const SPEECH_COMMANDS = ['START_SPEECH', 'STOP_SPEECH', 'PAUSE_SPEECH', 'RESUME_SPEECH'];

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  console.log('[KT bg] message:', message.type);

  if (message.type === 'OFFSCREEN_READY') {
    console.log('[KT bg] got OFFSCREEN_READY');
    if (offscreenReadyResolve) offscreenReadyResolve();
    return;
  }

  // Relay speech commands to the offscreen doc via port.
  if (SPEECH_COMMANDS.includes(message.type)) {
    if (offscreenPort) {
      console.log('[KT bg] relaying via port:', message.type);
      offscreenPort.postMessage(message); // forward the full message including apiKey
    } else {
      console.warn('[KT bg] no offscreen port for', message.type);
    }
    return;
  }

  if (message.type === 'ENSURE_OFFSCREEN') {
    ensureOffscreen()
      .then((r) => sendResponse({ ok: true, alreadyExisted: r.alreadyExisted }))
      .catch((e) => {
        console.error('[KT bg] ensureOffscreen error:', e);
        sendResponse({ ok: false, error: e.message });
      });
    return true;
  }

  if (message.type === 'CLOSE_OFFSCREEN') {
    closeOffscreen().then(() => sendResponse({ ok: true }));
    return true;
  }
});
