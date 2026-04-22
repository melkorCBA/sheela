// Content script — DOM Observer only.
// Captures click/change/submit events and forwards them to the side panel.

(function () {
  if (window.__ktRecorderInjected) return;
  window.__ktRecorderInjected = true;

  // ── Selector helpers ────────────────────────────────────────────────────

  function getCssSelector(el) {
    const parts = [];
    let node = el;
    while (node && node.nodeType === Node.ELEMENT_NODE) {
      let segment = node.tagName.toLowerCase();
      if (node.id) { segment += `#${CSS.escape(node.id)}`; parts.unshift(segment); break; }
      if (node.classList.length) {
        segment += Array.from(node.classList).slice(0, 2).map(c => `.${CSS.escape(c)}`).join('');
      }
      const parent = node.parentElement;
      if (parent) {
        const siblings = Array.from(parent.children).filter(s => s.tagName === node.tagName);
        if (siblings.length > 1) segment += `:nth-of-type(${siblings.indexOf(node) + 1})`;
      }
      parts.unshift(segment);
      node = node.parentElement;
    }
    return parts.join(' > ');
  }

  // ── DOM snapshot ────────────────────────────────────────────────────────
  // Compact, token-minimal format for AI consumption.
  // Each interactive element is a single colon-delimited string —
  // no repeated JSON key names, empty trailing fields are dropped.
  //
  // Formats:
  //   in:{type}:{id/name/testid}:{placeholder}:{value}
  //   btn:{label}
  //   a:{label}:{path}          (path only, not full origin)
  //   sel:{id/name}:{value}
  //   ta:{id/name/placeholder}:{value-preview}

  function isVisible(el) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return false;
    const s = getComputedStyle(el);
    return s.display !== 'none' && s.visibility !== 'hidden' && s.opacity !== '0';
  }

  function elLabel(el) {
    return (
      el.getAttribute('aria-label') ||
      el.dataset.testid ||
      el.name ||
      el.id ||
      (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80) ||
      ''
    );
  }

  function compact(...parts) {
    // Drop empty trailing fields, join with ':'
    let last = parts.length - 1;
    while (last > 0 && !parts[last]) last--;
    return parts.slice(0, last + 1).join(':');
  }

  function captureSnapshot() {
    const els = [];
    const SELECTOR = 'input:not([type=hidden]), button, select, textarea, a[href], [role="button"], [role="tab"], [role="menuitem"], [role="checkbox"], [role="radio"]';

    document.querySelectorAll(SELECTOR).forEach(el => {
      if (!isVisible(el)) return;
      const tag = el.tagName.toLowerCase();
      let entry = null;

      if (tag === 'input') {
        const type = el.type || 'text';
        if (['submit', 'reset', 'image', 'hidden'].includes(type)) return;
        const id   = el.dataset.testid || el.name || el.id || el.getAttribute('aria-label') || '';
        const ph   = el.getAttribute('placeholder') || '';
        const val  = (el.value || '').slice(0, 100);
        entry = compact('in', type, id, ph, val);
      } else if (tag === 'textarea') {
        const id  = el.dataset.testid || el.name || el.id || el.getAttribute('placeholder') || '';
        const val = (el.value || '').slice(0, 80);
        entry = compact('ta', id, val);
      } else if (tag === 'select') {
        const id  = el.dataset.testid || el.name || el.id || '';
        const val = el.value || '';
        entry = compact('sel', id, val);
      } else if (tag === 'a') {
        const label = elLabel(el);
        const path  = el.href ? new URL(el.href, location.href).pathname.slice(0, 60) : '';
        if (!label && !path) return;
        entry = compact('a', label, path);
      } else {
        // button or role-based
        const label = elLabel(el);
        if (!label) return;
        entry = 'btn:' + label;
      }

      if (entry) els.push(entry);
    });

    // Deduplicate (pages often repeat nav links)
    const unique = [...new Set(els)].slice(0, 80);

    return {
      url:   location.href,
      title: document.title,
      // Short text sample — just enough for the AI to know what section the user is in
      text:  (document.body.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 300),
      els:   unique,
    };
  }

  // ── Event dispatch ───────────────────────────────────────────────────────

  function dispatch(eventType, el) {
    chrome.runtime.sendMessage({
      type: 'DOM_EVENT',
      payload: {
        event:        eventType,
        timestamp:    Date.now(),
        testid:       el.dataset.testid || null,
        aria_label:   el.getAttribute('aria-label') || null,
        selector:     getCssSelector(el),
        snap: captureSnapshot(),
      },
    });
  }

  document.addEventListener('click',  e => dispatch('click',  e.target), { capture: true, passive: true });
  document.addEventListener('change', e => dispatch('change', e.target), { capture: true, passive: true });
  document.addEventListener('submit', e => dispatch('submit', e.target), { capture: true, passive: true });

  // ── Message handlers ─────────────────────────────────────────────────────

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === 'PING') {
      sendResponse({ ok: true });
      return;
    }
    if (message.type === 'CAPTURE_SNAPSHOT') {
      sendResponse({ ok: true, snapshot: captureSnapshot() });
      return;
    }
  });
})();
