// Offscreen document — Audio capture + Whisper transcription.

// Two separate thresholds:
//   SPEECH_THRESHOLD  — must exceed this for audio to count as "real speech"
//   SILENCE_THRESHOLD — below this = silence (ends the chunk)
// Background noise typically sits below SPEECH_THRESHOLD but above SILENCE_THRESHOLD,
// so chunks that never hit SPEECH_THRESHOLD are discarded without calling Whisper.
const SPEECH_THRESHOLD  = 0.035; // RMS needed to count as speech
const SILENCE_THRESHOLD = 0.012; // RMS below this = silence (end of chunk)
const SILENCE_MS        = 1200;  // ms of silence before flushing
const MIN_CHUNK_MS      = 800;   // don't flush before this
const MAX_CHUNK_MS      = 15000; // force-flush after 15s
const MIN_SPEECH_MS     = 350;   // chunk needs ≥350ms above SPEECH_THRESHOLD

let mediaStream = null;
let recorder    = null;
let running     = false;
let paused      = false;
let apiKey      = null;
let audioCtx    = null;
let analyser    = null;
let vadInterval = null;

function relay(msg) {
  if (port) {
    port.postMessage(msg);
  } else {
    chrome.runtime.sendMessage(msg).catch(() => {});
  }
}

// ── Transcription ─────────────────────────────────────────────────────────

async function transcribe(blob) {
  if (!apiKey) { relay({ type: 'SPEECH_ERROR', error: 'no-api-key' }); return; }
  if (blob.size < 1000) return;

  try {
    relay({ type: 'SPEECH_STATUS', status: 'transcribing' });

    const formData = new FormData();
    formData.append('file', blob, 'audio.webm');
    formData.append('model', 'whisper-1');

    const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}` },
      body: formData,
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      console.error('[KT offscreen] Whisper error', res.status, err);
      relay({ type: 'SPEECH_ERROR', error: `whisper-${res.status}` });
      return;
    }

    const data = await res.json();
    const text = (data.text || '').trim();
    if (text) {
      relay({ type: 'SPEECH_RESULT', transcript: text, isFinal: true, timestamp: Date.now() });
    }
    relay({ type: 'SPEECH_STATUS', status: 'listening' });

  } catch (err) {
    console.error('[KT offscreen] fetch error', err);
    relay({ type: 'SPEECH_ERROR', error: `network: ${err.message}` });
  }
}

// ── VAD helpers ───────────────────────────────────────────────────────────

function stopVAD() {
  if (vadInterval) { clearInterval(vadInterval); vadInterval = null; }
  if (analyser)    { analyser.disconnect(); analyser = null; }
}

// ── Recording loop ────────────────────────────────────────────────────────

function recordChunk() {
  if (!running || paused || !mediaStream) return;

  const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
    ? 'audio/webm;codecs=opus'
    : 'audio/webm';

  const chunks = [];
  recorder = new MediaRecorder(mediaStream, { mimeType });
  recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };

  recorder.onstop = () => {
    stopVAD();
    recorder = null;
    const blob       = new Blob(chunks, { type: mimeType });
    const hadSpeech  = chunkSpeechMs >= MIN_SPEECH_MS;
    // Restart next chunk immediately — no gap while Whisper runs.
    if (running && !paused) recordChunk();
    if (hadSpeech) transcribe(blob);
  };

  recorder.start();
  relay({ type: 'SPEECH_STATUS', status: 'listening' });

  // ── VAD loop ──
  const source = audioCtx.createMediaStreamSource(mediaStream);
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 512;
  source.connect(analyser);

  const buf = new Float32Array(analyser.fftSize);
  let silenceStart = null;
  const chunkStart = Date.now();
  chunkSpeechMs    = 0;

  vadInterval = setInterval(() => {
    if (!running || paused || !recorder || recorder.state !== 'recording') return;

    analyser.getFloatTimeDomainData(buf);
    const rms     = Math.sqrt(buf.reduce((s, v) => s + v * v, 0) / buf.length);
    const now     = Date.now();
    const elapsed = now - chunkStart;

    if (rms > SPEECH_THRESHOLD) {
      chunkSpeechMs += 100;  // count time above the higher speech bar
      silenceStart = null;
    } else if (rms <= SILENCE_THRESHOLD) {
      if (!silenceStart) silenceStart = now;
      if (elapsed > MIN_CHUNK_MS && now - silenceStart > SILENCE_MS) {
        stopVAD();
        if (recorder && recorder.state === 'recording') recorder.stop();
        return;
      }
    } else {
      // Between thresholds (ambient noise) — don't count as speech, don't reset silence timer
    }

    if (elapsed >= MAX_CHUNK_MS) {
      stopVAD();
      if (recorder && recorder.state === 'recording') recorder.stop();
    }
  }, 100);
}

let chunkSpeechMs = 0;

// ── Start / stop ──────────────────────────────────────────────────────────

async function startRecording(key) {
  apiKey = key || apiKey;
  if (running) return;
  if (!apiKey) { relay({ type: 'SPEECH_ERROR', error: 'no-api-key' }); return; }

  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (err) {
    relay({ type: 'SPEECH_ERROR', error: `mic-denied: ${err.message}` });
    return;
  }

  audioCtx = new AudioContext();
  running  = true;
  paused   = false;
  recordChunk();
}

function stopRecording() {
  running = false;
  paused  = false;
  stopVAD();
  if (recorder && recorder.state === 'recording') {
    recorder.ondataavailable = null;
    recorder.onstop = null;
    recorder.stop();
    recorder = null;
  }
  if (mediaStream) { mediaStream.getTracks().forEach(t => t.stop()); mediaStream = null; }
  if (audioCtx)   { audioCtx.close(); audioCtx = null; }
  relay({ type: 'SPEECH_STATUS', status: 'stopped' });
}

function pauseRecording() {
  paused = true;
  stopVAD();
  if (recorder && recorder.state === 'recording') recorder.stop();
}

function resumeRecording() {
  if (!running) return;
  paused = false;
  recordChunk();
}

// ── Port connection to background SW ─────────────────────────────────────

const port = chrome.runtime.connect({ name: 'kt-offscreen' });

port.onMessage.addListener((message) => {
  if (message.type === 'START_SPEECH')  startRecording(message.apiKey);
  if (message.type === 'STOP_SPEECH')   stopRecording();
  if (message.type === 'PAUSE_SPEECH')  pauseRecording();
  if (message.type === 'RESUME_SPEECH') resumeRecording();
});

port.onDisconnect.addListener(() => {
  console.log('[KT offscreen] port disconnected');
});

relay({ type: 'OFFSCREEN_READY' });
