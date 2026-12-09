// CivicReady content script. Quiet until the person asks for help on this page (or the site is on their
// "always help" list). For HTML forms it reads field LABELS only, never what anyone types (on-device format
// checks run inside this page). For PDF windows, it renders all pages in a scrollable reader with pins
// attached to each page. For images and general webpages, pins stay locked to scroll containers and elements.
(() => {
  if (window.__civicReadyLoaded) return;
  window.__civicReadyLoaded = true;

  // ---------- On the CivicReady app itself: relay live portal pages to it ----------
  if (document.querySelector('meta[name="civicready-app"]')) {
    const LOCAL_APPS = ['http://localhost:3000', 'http://127.0.0.1:3000'];
    let port = null;
    const toPage = (message) => window.postMessage({ source: 'civicready-extension', ...message }, location.origin);
    const connect = () => {
      if (port) return port;
      try {
        port = chrome.runtime.connect({ name: 'civic-live' });
      } catch {
        return null;
      }
      port.onMessage.addListener(toPage);
      port.onDisconnect.addListener(() => { port = null; });
      return port;
    };
    chrome.storage.local.get('appUrl').then(({ appUrl }) => {
      let appOrigin = '';
      try { appOrigin = new URL(appUrl || LOCAL_APPS[0]).origin; } catch { /* bad setting */ }
      if (location.origin !== appOrigin && !LOCAL_APPS.includes(location.origin)) return;
      window.addEventListener('message', (event) => {
        if (event.source !== window || event.origin !== location.origin) return;
        const data = event.data;
        if (data?.source !== 'civicready-app') return;
        if (data.type === 'live:hello') {
          toPage({ type: 'live:present', version: chrome.runtime.getManifest().version });
          connect()?.postMessage({ type: 'hello' });
        } else if (data.type === 'live:enable' && typeof data.host === 'string') {
          connect()?.postMessage({ type: 'enable', host: data.host });
        }
      });
      toPage({ type: 'live:present', version: chrome.runtime.getManifest().version });
    });
    return;
  }

  const MAX_FIELDS = 40;
  const MAX_OPTIONS = 12;
  const SKIP_TYPES = new Set(['password', 'hidden', 'file', 'submit', 'button', 'reset', 'image']);
  const CONTROLS = 'input:not([type=hidden]), select, textarea';
  const BRAND = '#7A243B';

  /** @type {{ formats: any, i18n: any } | undefined} */
  let mods;
  /** Active session, or null while the extension is quiet. */
  let state = null;
  let runToken = 0;
  /** Every control the last form scan looked at, so new fields (multi-step forms) can be told apart. */
  let seen = new WeakSet();
  /** Most recent right-clicked element, used when user triggers "Explain this image". */
  let lastContextTarget = null;

  addEventListener('contextmenu', (event) => {
    lastContextTarget = event.target instanceof Element ? event.target : null;
  }, true);

  const loadModules = async () => {
    mods ??= {
      formats: await import(chrome.runtime.getURL('lib/formats.js')),
      i18n: await import(chrome.runtime.getURL('lib/i18n.js')),
    };
    return mods;
  };

  // ---------- Reading HTML forms (labels only) ----------

  const clean = (text, max = 120) => String(text ?? '').replace(/\s+/g, ' ').trim().replace(/^[\s*:]+|[\s*:]+$/g, '').slice(0, max);

  function textOf(node) {
    if (!node) return '';
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
    const copy = node.cloneNode(true);
    copy.querySelectorAll('input, select, textarea, script, style, template, option, button').forEach((child) => child.remove());
    return copy.textContent ?? '';
  }

  function precedingText(el) {
    let node = el;
    for (let level = 0; level <= 2 && node && node !== document.body; level++) {
      for (let sib = node.previousSibling; sib; sib = sib.previousSibling) {
        if (sib.nodeType === Node.TEXT_NODE) {
          const text = clean(sib.textContent);
          if (text) return text;
          continue;
        }
        if (sib.nodeType !== Node.ELEMENT_NODE || ['SCRIPT', 'STYLE', 'TEMPLATE'].includes(sib.tagName)) continue;
        if (sib.matches(CONTROLS) || sib.querySelector(CONTROLS)) return '';
        const text = clean(textOf(sib));
        if (text) return text;
      }
      node = node.parentElement;
    }
    return '';
  }

  function rawLabel(el) {
    const candidates = [
      () => (el.id ? textOf(document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) : ''),
      () => (el.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean).map((id) => textOf(document.getElementById(id))).join(' '),
      () => el.getAttribute('aria-label') ?? '',
      () => textOf(el.closest('label')),
      () => precedingText(el),
      () => el.getAttribute('placeholder') ?? '',
      () => (el.getAttribute('name') ?? '').replace(/[_\-[\].]+/g, ' '),
    ];
    for (const read of candidates) {
      const text = read();
      if (clean(text)) return text;
    }
    return '';
  }

  function isVisible(el) {
    if (el.disabled) return false;
    if (el.closest('[data-civic-ignore]')) return false;
    if (!el.getClientRects().length) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width < 2 && rect.height < 2) return false;
    const style = getComputedStyle(el);
    return style.visibility !== 'hidden' && style.display !== 'none';
  }

  function typeOf(el) {
    if (el instanceof HTMLSelectElement) return 'select';
    if (el instanceof HTMLTextAreaElement) return 'textarea';
    return (el.getAttribute('type') ?? 'text').toLowerCase().replace(/[^a-z-]/g, '') || 'text';
  }

  function nextCivicId() {
    let max = -1;
    document.querySelectorAll('[data-civic-id]').forEach((node) => {
      const n = Number(node.getAttribute('data-civic-id')?.slice(1));
      if (Number.isInteger(n)) max = Math.max(max, n);
    });
    return max + 1;
  }

  function scanFormPage() {
    const seenRadioGroups = new Set();
    const elements = [];
    seen = new WeakSet();
    for (const el of document.querySelectorAll('input, select, textarea')) {
      if (el instanceof HTMLInputElement && SKIP_TYPES.has(el.type)) continue;
      if (!isVisible(el)) continue;
      seen.add(el);
      if (elements.length >= MAX_FIELDS) continue;
      if (el instanceof HTMLInputElement && el.type === 'radio' && el.name) {
        if (seenRadioGroups.has(el.name)) continue;
        seenRadioGroups.add(el.name);
      }
      elements.push(el);
    }
    let next = nextCivicId();
    const fields = elements.map((el) => {
      if (!/^c\d{1,3}$/.test(el.getAttribute('data-civic-id') ?? '')) el.setAttribute('data-civic-id', `c${next++}`);
      const type = typeOf(el);
      let label = rawLabel(el);
      let options;
      if (type === 'radio') {
        const group = el.name ? [...document.querySelectorAll(`input[type=radio][name="${CSS.escape(el.name)}"]`)] : [el];
        const legend = el.closest('fieldset')?.querySelector('legend');
        options = group.map((radio) => clean(rawLabel(radio), 100)).filter(Boolean).slice(0, MAX_OPTIONS);
        label = legend ? textOf(legend) : precedingText(group[0].closest('label') ?? group[0]) || label;
      } else if (el instanceof HTMLSelectElement) {
        options = [...el.options].map((option) => clean(option.text, 100)).filter(Boolean).slice(0, MAX_OPTIONS);
      }
      const required = el.required || el.getAttribute('aria-required') === 'true' || /\*\s*:?\s*$/.test(label.trim());
      return {
        el,
        field: {
          id: el.getAttribute('data-civic-id'),
          label: clean(label) || clean(type),
          type,
          required,
          ...(options?.length ? { options } : {}),
        },
      };
    });
    const headings = readHeadings();
    return {
      scan: {
        page: { title: clean(document.title, 200), host: location.hostname, headings },
        path: location.pathname,
        fields: fields.map((f) => f.field),
      },
      elements: fields,
    };
  }

  // ---------- Reading PDFs, images, and general webpage content ----------

  function readHeadings() {
    return [...document.querySelectorAll('h1, h2, h3')].map((h) => clean(textOf(h), 200)).filter(Boolean).slice(0, 16);
  }

  function findPdfEmbed() {
    const candidates = [...document.querySelectorAll('embed[type="application/pdf"], object[type="application/pdf"], iframe[src*=".pdf"]')];
    return candidates.find((node) => {
      const rect = node.getBoundingClientRect();
      return rect.width >= 200 && rect.height >= 200;
    }) ?? null;
  }

  function isPdfPage() {
    if (document.contentType === 'application/pdf') return true;
    if (/\.pdf([?#].*)?$/i.test(location.pathname)) return true;
    return Boolean(findPdfEmbed());
  }

  function pdfSourceUrl() {
    if (document.contentType === 'application/pdf' || /\.pdf([?#].*)?$/i.test(location.pathname)) {
      return location.href;
    }
    const embed = findPdfEmbed();
    const raw = embed?.getAttribute('src') || embed?.getAttribute('data');
    if (raw && raw !== 'about:blank') {
      try { return new URL(raw, location.href).href; } catch { /* ignore */ }
    }
    return location.href;
  }

  function isImagePage() {
    return Boolean(document.contentType?.startsWith('image/'));
  }

  function findImageTarget(srcUrl) {
    if (isImagePage()) {
      const img = document.querySelector('img');
      if (img && isVisible(img)) return img;
    }
    if (lastContextTarget) {
      const imgOrCanvas = lastContextTarget.closest('img, canvas');
      if (imgOrCanvas && isVisible(imgOrCanvas)) return imgOrCanvas;
    }
    if (srcUrl) {
      const imgs = [...document.querySelectorAll('img')].filter(isVisible);
      const match = imgs.find((img) => img.currentSrc === srcUrl || img.src === srcUrl);
      if (match) return match;
    }
    return null;
  }

  function extractReadableText(max = 24_000) {
    if (isPdfPage() || isImagePage()) return '';
    const root = document.querySelector('main, article, [role="main"]') ?? document.body;
    if (!root) return '';
    const clone = root.cloneNode(true);
    clone.querySelectorAll('script, style, noscript, template, svg, nav, footer, civicready-overlay, [data-civic-ignore], [aria-hidden="true"]')
      .forEach((node) => node.remove());
    return String(clone.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  }

  /** Finds the primary scrollable element (document.scrollingElement or an inner scroll container). */
  function findScrollContainer() {
    const docEl = document.scrollingElement || document.documentElement;
    if (docEl && docEl.scrollHeight > docEl.clientHeight + 20) return docEl;
    let best = docEl;
    let bestArea = 0;
    for (const node of document.querySelectorAll('main, [role="main"], div, section')) {
      if (node.scrollHeight <= node.clientHeight + 40) continue;
      const ov = getComputedStyle(node).overflowY;
      if (ov !== 'auto' && ov !== 'scroll' && ov !== 'overlay') continue;
      const r = node.getBoundingClientRect();
      const area = r.width * r.height;
      if (area > bestArea && r.width > innerWidth * 0.4 && r.height > innerHeight * 0.4) {
        best = node;
        bestArea = area;
      }
    }
    return best;
  }

  // ---------- UI (Shadow DOM, so page styles can't leak in or out) ----------

  const CSS_TEXT = `
    :host { all: initial; }
    * { box-sizing: border-box; }
    .ui { font-family: system-ui, "Segoe UI", "Noto Sans Sinhala", "Iskoola Pota", "Noto Sans Tamil", "Latha", Roboto, sans-serif; font-size: 14px; line-height: 1.45; color: #1f1a1c; }
    .layer { position: fixed; inset: 0; pointer-events: none; z-index: 2; }
    .pdf-workspace { position: fixed; inset: 0; width: 100vw; height: 100vh; display: flex; background: #2b2d30; pointer-events: auto; z-index: 1; }
    .pdf-workspace[hidden] { display: none; }
    .pdf-scroll { flex: 1; height: 100%; overflow-y: auto; overflow-x: auto; padding: 20px 16px 40px; display: flex; flex-direction: column; align-items: center; gap: 18px; }
    .pdf-page { position: relative; background: #fff; box-shadow: 0 6px 24px rgba(0,0,0,.4); flex-shrink: 0; }
    .pdf-page canvas { display: block; width: 100%; height: auto; }
    .page-overlay { position: absolute; inset: 0; pointer-events: none; }
    .page-badge { position: absolute; right: 10px; top: 8px; background: rgba(31,26,28,.72); color: #fff; font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 999px; pointer-events: none; }
    .dot { position: fixed; left: 0; top: 0; width: 16px; height: 16px; border-radius: 50%; border: 2px solid #fff; background: ${BRAND};
      box-shadow: 0 1px 4px rgba(0,0,0,.35); pointer-events: auto; cursor: pointer; padding: 0; display: grid; place-items: center; transition: transform .1s; }
    .dot svg { width: 9px; height: 9px; }
    .dot.warn { background: #b42318; }
    .dot:hover, .dot.active { box-shadow: 0 0 0 3px rgba(122,36,59,.3), 0 1px 4px rgba(0,0,0,.35); }
    .pin { position: fixed; left: 0; top: 0; min-width: 22px; height: 22px; padding: 0 5px; border-radius: 999px; border: 2px solid #fff; background: ${BRAND};
      color: #fff; font-size: 11px; font-weight: 700; box-shadow: 0 2px 6px rgba(0,0,0,.35); pointer-events: auto; cursor: pointer; display: grid; place-items: center; z-index: 3; }
    .page-overlay .pin { position: absolute; transform: translate(-50%, -50%); }
    .pin:hover, .pin.active { box-shadow: 0 0 0 3px rgba(122,36,59,.35), 0 2px 8px rgba(0,0,0,.4); background: #5f1b2d; }
    .vbox { position: fixed; left: 0; top: 0; border: 2px dashed rgba(122,36,59,.42); background: rgba(122,36,59,.04); border-radius: 4px; pointer-events: none; }
    .vbox.active { border-color: ${BRAND}; border-style: solid; background: rgba(122,36,59,.12); }
    .page-overlay .vbox { position: absolute; border-color: rgba(122,36,59,.35); background: rgba(122,36,59,.03); }
    .page-overlay .vbox.active { border-color: ${BRAND}; border-style: solid; background: rgba(122,36,59,.11); }
    .line { position: fixed; left: 0; top: 0; height: 3px; border-radius: 2px; pointer-events: none;
      background: repeating-linear-gradient(90deg, #d92d20 0 6px, transparent 6px 8px); }
    .line.warning { background: repeating-linear-gradient(90deg, #dc6803 0 6px, transparent 6px 8px); }
    .card { position: fixed; left: 0; top: 0; width: min(340px, calc(100vw - 16px)); background: #fff; border: 1px solid #e4d7db; border-top: 4px solid ${BRAND};
      border-radius: 10px; box-shadow: 0 10px 30px rgba(31,26,28,.22); padding: 12px 14px; pointer-events: auto; max-height: 70vh; overflow: auto; z-index: 4; }
    .card[hidden], .panel[hidden] { display: none; }
    .card h2 { font-size: 15px; margin: 0; font-weight: 700; color: #1f1a1c; }
    .meta { font-size: 12px; color: #6b5d62; margin: 2px 0 0; }
    .badge { display: inline-block; font-size: 11px; font-weight: 600; padding: 1px 7px; border-radius: 999px; margin-left: 6px; vertical-align: 2px; background: #f4e8ec; color: ${BRAND}; }
    .badge.opt { background: #f0f0f0; color: #555; }
    .section { margin-top: 10px; }
    .section h3 { font-size: 11px; text-transform: uppercase; letter-spacing: .04em; color: #6b5d62; margin: 0 0 2px; font-weight: 700; }
    .section p { margin: 0; }
    .example { font-family: "Segoe Print", "Comic Sans MS", cursive; color: #1d3f8f; }
    .example small { font-family: system-ui, sans-serif; color: #6b5d62; font-size: 11px; margin-left: 6px; }
    .caution p { color: #8a3b00; }
    .problem { margin-top: 10px; background: #fef3f2; border: 1px solid #fecdca; color: #912018; border-radius: 8px; padding: 8px 10px; }
    .problem.warning { background: #fffaeb; border-color: #fedf89; color: #93370d; }
    .ask { display: inline-block; margin-top: 12px; color: #fff; background: ${BRAND}; text-decoration: none; font-weight: 600; font-size: 13px; padding: 6px 12px; border-radius: 8px; border: 0; cursor: pointer; }
    .ask:hover { background: #5f1b2d; }
    .pdf-frame { position: fixed; inset: 0; width: 100vw; height: 100vh; border: 0; pointer-events: auto; z-index: 5; background: #2b2d30; }
    .pdf-frame[hidden] { display: none; }
    .bubble-fab { position: fixed; right: 16px; bottom: 16px; height: 50px; min-width: 50px; padding: 0 12px; border-radius: 999px; border: 2px solid #fff;
      background: ${BRAND}; color: #fff; display: flex; align-items: center; justify-content: center; gap: 7px;
      box-shadow: 0 8px 24px rgba(31,26,28,.32); pointer-events: auto; cursor: pointer; z-index: 3; }
    .bubble-fab:hover { background: #5f1b2d; transform: translateY(-1px); }
    .bubble-fab[hidden] { display: none; }
    .bubble-fab img { width: 22px; height: 22px; border-radius: 50%; background: #fff; }
    .bubble-badge { background: #fff; color: ${BRAND}; font-size: 12px; font-weight: 800; border-radius: 999px; padding: 1px 7px; }
    .bubble-badge[hidden] { display: none; }
    .panel { position: fixed; right: 16px; bottom: 76px; width: min(390px, calc(100vw - 32px)); height: min(540px, calc(100vh - 96px)); background: #fff;
      border: 1px solid #e4d7db; border-radius: 16px; box-shadow: 0 14px 40px rgba(31,26,28,.24); pointer-events: auto; overflow: hidden;
      z-index: 3; display: flex; flex-direction: column; }
    .panel[hidden] { display: none; }
    .panel header { display: flex; align-items: center; justify-content: space-between; gap: 8px; background: ${BRAND}; color: #fff; padding: 8px 10px; font-weight: 700; flex-shrink: 0; }
    .bubble-tabs { display: flex; gap: 4px; }
    .bubble-tabs button { all: unset; cursor: pointer; padding: 4px 11px; border-radius: 999px; font-size: 13px; font-weight: 600; color: rgba(255,255,255,.82); }
    .bubble-tabs button.active { background: #fff; color: ${BRAND}; }
    .hdr-btns { display: flex; gap: 4px; }
    .hdr-btns button { all: unset; cursor: pointer; font-size: 13px; padding: 2px 8px; border-radius: 6px; color: #fff; }
    .hdr-btns button:hover, .hdr-btns button:focus-visible { background: rgba(255,255,255,.18); }
    .panel .body { padding: 10px 14px 14px; overflow-y: auto; flex: 1; }
    .panel .body[hidden] { display: none; }
    .bubble-chat { display: flex; flex-direction: column; flex: 1; min-height: 0; }
    .bubble-chat[hidden] { display: none; }
    .chat-messages { flex: 1; overflow-y: auto; padding: 12px; display: flex; flex-direction: column; gap: 9px; background: #faf7f8; }
    .chat-msg { max-width: 88%; padding: 8px 11px; border-radius: 12px; font-size: 13px; line-height: 1.45; white-space: pre-wrap; }
    .chat-msg.user { align-self: flex-end; background: ${BRAND}; color: #fff; border-bottom-right-radius: 4px; }
    .chat-msg.assistant { align-self: flex-start; background: #fff; border: 1px solid #e4d7db; color: #1f1a1c; border-bottom-left-radius: 4px; }
    .chat-msg.intro { align-self: stretch; max-width: 100%; background: #f4e8ec; color: #5f1b2d; border: 0; font-size: 12.5px; }
    .chat-followups { display: flex; flex-wrap: wrap; gap: 6px; }
    .chat-chip { cursor: pointer; background: #f4e8ec; color: ${BRAND}; border: 1px solid #e4cdd4; border-radius: 999px; padding: 4px 10px; font-size: 12px; font-weight: 600; font-family: inherit; text-align: left; }
    .chat-chip:hover { background: #ead4dc; }
    .chat-form { display: flex; gap: 6px; padding: 8px 10px; border-top: 1px solid #e4d7db; background: #fff; flex-shrink: 0; }
    .chat-form input { flex: 1; min-width: 0; border: 1px solid #e4d7db; border-radius: 8px; padding: 7px 10px; font: inherit; font-size: 13px; }
    .chat-form input:focus { outline: 2px solid ${BRAND}; outline-offset: 1px; }
    .chat-form button { background: ${BRAND}; color: #fff; border: 0; border-radius: 8px; padding: 7px 12px; font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
    .chat-form button:disabled { opacity: .6; cursor: progress; }
    .panel h2 { font-size: 15px; margin: 0 0 4px; }
    .panel h3 { font-size: 12px; text-transform: uppercase; letter-spacing: .04em; color: #6b5d62; margin: 12px 0 5px; font-weight: 700; }
    .panel p { margin: 0 0 8px; }
    .panel ul, .panel ol { margin: 4px 0 8px; padding-left: 18px; }
    .panel li { margin-bottom: 5px; }
    .panel a { color: ${BRAND}; font-weight: 600; }
    .type-pill { display: inline-block; font-size: 11px; font-weight: 700; background: #f4e8ec; color: ${BRAND}; border-radius: 999px; padding: 1px 8px; margin-bottom: 6px; }
    .field-list { list-style: none; padding: 0 !important; margin: 6px 0 8px; display: grid; gap: 6px; }
    .field-item { border: 1px solid #eee4e7; border-radius: 8px; padding: 8px 10px; background: #fcfafb; cursor: pointer; transition: border-color .12s, background .12s; }
    .field-item:hover, .field-item.active { border-color: ${BRAND}; background: #faf2f5; }
    .field-item-head { display: flex; align-items: flex-start; gap: 8px; font-weight: 600; font-size: 13px; }
    .field-num { min-width: 20px; height: 20px; padding: 0 5px; border-radius: 999px; background: ${BRAND}; color: #fff; font-size: 11px; font-weight: 700; display: grid; place-items: center; flex-shrink: 0; margin-top: 1px; }
    .field-item p { margin: 4px 0 0 28px; font-size: 12.5px; color: #3d3337; }
    .field-item .ex { color: #1d3f8f; font-size: 12px; }
    .field-item .warn-txt { color: #8a3b00; font-size: 12px; }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; align-items: center; }
    .btn-sec { cursor: pointer; background: #f4e8ec; color: ${BRAND}; border: 0; border-radius: 8px; padding: 6px 10px; font-size: 12px; font-weight: 600; font-family: inherit; }
    .btn-sec:hover { background: #ead4dc; }
    .btn-pri { cursor: pointer; background: ${BRAND}; color: #fff; border: 0; border-radius: 8px; padding: 7px 12px; font-size: 12.5px; font-weight: 700; font-family: inherit; }
    .btn-pri:hover { background: #5f1b2d; }
    .status { color: #6b5d62; }
    .status.error { color: #912018; }
    .fine { font-size: 12px; color: #6b5d62; border-top: 1px solid #eee; padding-top: 8px; margin-top: 10px; }
    @media (prefers-reduced-motion: reduce) { .dot, .pin { transition: none; } }
  `;

  function checkIcon() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 12 12');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    for (const [name, value] of Object.entries({ d: 'M2.2 6.4 4.8 9 9.8 3.4', fill: 'none', stroke: '#fff', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) {
      path.setAttribute(name, value);
    }
    svg.append(path);
    return svg;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function createUi() {
    const host = document.createElement('civicready-overlay');
    host.style.setProperty('all', 'initial');
    host.style.setProperty('position', 'fixed');
    host.style.setProperty('z-index', '2147483647');
    host.style.setProperty('inset', '0 auto auto 0');
    const root = host.attachShadow({ mode: 'closed' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS_TEXT);
    root.adoptedStyleSheets = [sheet];
    const ui = el('div', 'ui');
    const pdfFrame = document.createElement('iframe');
    pdfFrame.className = 'pdf-frame';
    pdfFrame.hidden = true;
    const layer = el('div', 'layer');
    const vbox = el('div', 'vbox');
    vbox.hidden = true;
    const card = el('div', 'card');
    card.hidden = true;
    card.setAttribute('role', 'dialog');
    const panel = el('aside', 'panel');
    panel.setAttribute('aria-live', 'polite');
    const fab = el('button', 'bubble-fab');
    fab.type = 'button';
    fab.setAttribute('aria-label', 'CivicReady');
    const fabImg = document.createElement('img');
    fabImg.src = chrome.runtime.getURL('icons/icon32.png');
    fabImg.alt = '';
    const fabBadge = el('span', 'bubble-badge');
    fabBadge.hidden = true;
    fab.append(fabImg, fabBadge);
    ui.append(pdfFrame, layer, vbox, card, panel, fab);
    root.append(ui);
    document.documentElement.append(host);
    return { host, ui, pdfFrame, layer, vbox, card, panel, fab, fabBadge, collapsed: false, tab: 'guide' };
  }

  const tr = (key, vars) => mods.i18n.t(state?.settings.language ?? 'en', key, vars);

  function setBubbleCollapsed(collapsed) {
    if (!state) return;
    state.ui.collapsed = collapsed;
    state.ui.panel.hidden = collapsed || !state.ui.pdfFrame.hidden;
    if (!collapsed && state.ui.tab === 'chat') {
      renderBubbleChat();
    }
  }

  function renderBubbleChat() {
    if (!state?.chatRefs) return;
    const { messagesEl, inputEl, sendBtn } = state.chatRefs;
    messagesEl.replaceChildren();
    messagesEl.append(el('div', 'chat-msg intro', tr('chatIntro')));
    for (const msg of state.chatHistory) {
      messagesEl.append(el('div', `chat-msg ${msg.role}`, msg.content));
      if (msg.role === 'assistant' && msg.followUps?.length) {
        const chips = el('div', 'chat-followups');
        for (const prompt of msg.followUps) {
          const btn = el('button', 'chat-chip', prompt);
          btn.type = 'button';
          btn.addEventListener('click', () => { void sendBubbleChat(prompt); });
          chips.append(btn);
        }
        messagesEl.append(chips);
      }
    }
    if (state.chatBusy) {
      messagesEl.append(el('div', 'chat-msg assistant', tr('thinking')));
    }
    inputEl.placeholder = tr('chatPlaceholder');
    sendBtn.textContent = tr('send');
    sendBtn.disabled = state.chatBusy;
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  async function sendBubbleChat(message, fieldOverride) {
    if (!state) return;
    const cleanMsg = String(message ?? '').trim();
    if (!cleanMsg || state.chatBusy) return;
    if (fieldOverride) state.chatContextOverride = fieldOverride;

    state.ui.tab = 'chat';
    state.ui.collapsed = false;
    state.chatHistory.push({ role: 'user', content: cleanMsg });
    state.chatBusy = true;
    renderPanel();
    if (state.chatRefs) state.chatRefs.inputEl.value = '';
    renderBubbleChat();

    const g = state.contentGuide;
    const fg = state.guide;
    const context = {
      title: g?.title || fg?.formTitle || clean(document.title, 200),
      contentType: state.mode === 'form' ? 'form' : (g?.contentType || 'webpage'),
      ...(g?.summary || fg?.formPurpose ? { summary: (g?.summary || fg?.formPurpose || '').slice(0, 1200) } : {}),
      ...(g?.matchedServiceId || fg?.matchedServiceId ? { serviceId: g?.matchedServiceId || fg?.matchedServiceId } : {}),
      ...(state.chatContextOverride ?? {}),
    };

    try {
      const response = await chrome.runtime.sendMessage({
        type: 'civic:assist-chat',
        payload: {
          message: cleanMsg,
          history: state.chatHistory.slice(0, -1).slice(-8).map(({ role, content }) => ({ role, content })),
          context,
        },
      });
      if (!state) return;
      if (response?.ok && response.data?.reply) {
        state.chatHistory.push({ role: 'assistant', content: response.data.reply, followUps: response.data.followUps ?? [] });
      } else {
        state.chatHistory.push({ role: 'assistant', content: response?.message || tr('serverErrorContent') });
      }
    } catch (err) {
      if (state) state.chatHistory.push({ role: 'assistant', content: String(err?.message ?? err) });
    } finally {
      if (state) {
        state.chatBusy = false;
        renderBubbleChat();
        state.chatRefs?.inputEl?.focus();
      }
    }
  }

  // ---------- Panel ----------

  function renderPanel() {
    const { panel, fab, fabBadge, pdfFrame } = state.ui;
    const embedded = !pdfFrame.hidden;
    fab.hidden = embedded;
    panel.hidden = embedded || state.ui.collapsed;

    const count = state.mode === 'content'
      ? (state.contentGuide?.fields?.length ?? 0)
      : [...state.fields.values()].filter((r) => r.helpful).length;
    fabBadge.hidden = count === 0;
    fabBadge.textContent = String(count);

    panel.replaceChildren();
    const header = el('header');
    const tabs = el('div', 'bubble-tabs');
    tabs.setAttribute('role', 'tablist');
    const tabGuide = el('button', state.ui.tab === 'guide' ? 'active' : '', tr('tabGuide'));
    tabGuide.type = 'button';
    tabGuide.addEventListener('click', () => { state.ui.tab = 'guide'; renderPanel(); });
    const tabChat = el('button', state.ui.tab === 'chat' ? 'active' : '', tr('tabChat'));
    tabChat.type = 'button';
    tabChat.addEventListener('click', () => { state.ui.tab = 'chat'; renderPanel(); state.chatRefs?.inputEl?.focus(); });
    tabs.append(tabGuide, tabChat);

    const hdrBtns = el('div', 'hdr-btns');
    const toggle = el('button', '', '▾');
    toggle.setAttribute('aria-label', tr('close'));
    toggle.addEventListener('click', () => setBubbleCollapsed(true));
    const off = el('button', '', '✕');
    off.setAttribute('aria-label', tr('turnOff'));
    off.title = tr('turnOff');
    off.addEventListener('click', () => stop());
    hdrBtns.append(toggle, off);
    header.append(tabs, hdrBtns);
    panel.append(header);

    const body = el('div', 'body');
    body.hidden = state.ui.tab !== 'guide';

    const chatBox = el('div', 'bubble-chat');
    chatBox.hidden = state.ui.tab !== 'chat';
    const messagesEl = el('div', 'chat-messages');
    const chatForm = el('form', 'chat-form');
    const inputEl = document.createElement('input');
    inputEl.type = 'text';
    inputEl.maxLength = 600;
    inputEl.autocomplete = 'off';
    const sendBtn = el('button', '', tr('send'));
    sendBtn.type = 'submit';
    chatForm.append(inputEl, sendBtn);
    chatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      void sendBubbleChat(inputEl.value);
    });
    chatBox.append(messagesEl, chatForm);
    state.chatRefs = { messagesEl, inputEl, sendBtn };
    renderBubbleChat();

    if (state.status) body.append(el('p', `status${state.statusError ? ' error' : ''}`, state.status));

    if (state.mode === 'content' && state.contentGuide) {
      const g = state.contentGuide;
      body.append(el('span', 'type-pill', tr(`contentType.${g.contentType}`)));
      body.append(el('h2', '', g.title));
      if (g.summary) {
        body.append(el('h3', '', tr('summaryHeading')));
        body.append(el('p', '', g.summary));
      }
      if (g.keyPoints?.length) {
        body.append(el('h3', '', tr('keyPointsHeading')));
        const ul = el('ul');
        for (const kp of g.keyPoints) {
          const li = el('li');
          if (kp.title) li.append(el('strong', '', `${kp.title}: `));
          li.append(document.createTextNode(kp.detail));
          ul.append(li);
        }
        body.append(ul);
      }
      if (g.steps?.length) {
        body.append(el('h3', '', tr('stepsHeading')));
        const ol = el('ol');
        for (const step of g.steps) ol.append(el('li', '', step));
        body.append(ol);
      }
      if (g.fields?.length) {
        body.append(el('h3', '', tr('fieldsCount', { n: g.fields.length })));
        const list = el('ul', 'field-list');
        for (const item of g.fields) {
          const li = el('li', `field-item${state.openId === item.id ? ' active' : ''}`);
          li.dataset.fieldId = item.id;
          const head = el('div', 'field-item-head');
          head.append(el('span', 'field-num', String(item.n)));
          const title = item.translatedLabel && item.translatedLabel !== item.label
            ? `${item.translatedLabel} (${item.label})`
            : item.label;
          head.append(el('span', '', title));
          li.append(head);
          if (item.whatToWrite) li.append(el('p', '', item.whatToWrite));
          if (item.example) li.append(el('p', 'ex', `${tr('example')}: ${item.example}`));
          if (item.caution) li.append(el('p', 'warn-txt', `${tr('caution')}: ${item.caution}`));
          li.addEventListener('click', () => focusPin(item.id));
          list.append(li);
        }
        body.append(list);
      }
      if (g.service) {
        const docs = g.service.mandatoryDocuments ?? [];
        body.append(el('p', '', g.service.name));
        if (docs.length) {
          body.append(el('strong', '', tr('documentsNeeded')));
          const list = el('ul');
          docs.forEach((doc) => list.append(el('li', '', doc)));
          body.append(list);
        }
      }
      const actions = el('div', 'actions');
      if (state.pendingParts && state.pendingParts.nextIndex < state.pendingParts.parts.length) {
        const remaining = state.pendingParts.parts.length - state.pendingParts.nextIndex;
        const contBtn = el('button', 'btn-pri', tr('continueParts', { next: Math.min(15, remaining) }));
        contBtn.type = 'button';
        contBtn.addEventListener('click', () => { void continueContentParts(); });
        actions.append(contBtn);
      }
      const rescan = el('button', 'btn-sec', tr('rescanView'));
      rescan.type = 'button';
      rescan.addEventListener('click', () => void startContentScan({ mode: 'auto', forceVisual: true }));
      actions.append(rescan);
      const askBtn = el('button', 'btn-sec', tr('askPage'));
      askBtn.type = 'button';
      askBtn.addEventListener('click', () => {
        void sendBubbleChat(tr('askContentQuestion', { form: g.title }));
      });
      actions.append(askBtn);
      body.append(actions);
    } else {
      const guide = state.guide;
      if (guide) {
        body.append(el('h2', '', guide.formTitle));
        if (guide.formPurpose) body.append(el('p', '', guide.formPurpose));
        if (guide.service) {
          const docs = guide.service.mandatoryDocuments ?? [];
          body.append(el('p', '', guide.service.name));
          if (docs.length) {
            body.append(el('strong', '', tr('documentsNeeded')));
            const list = el('ul');
            docs.forEach((doc) => list.append(el('li', '', doc)));
            body.append(list);
          }
        }
      }
      const actions = el('div', 'actions');
      const visualBtn = el('button', 'btn-sec', tr('scanScreenBtn'));
      visualBtn.type = 'button';
      visualBtn.addEventListener('click', () => void startContentScan({ mode: 'auto', forceVisual: true }));
      actions.append(visualBtn);
      if (guide) {
        const askBtn = el('button', 'btn-sec', tr('askPage'));
        askBtn.type = 'button';
        askBtn.addEventListener('click', () => {
          void sendBubbleChat(tr('askContentQuestion', { form: guide.formTitle }));
        });
        actions.append(askBtn);
      }
      body.append(actions);
    }

    body.append(el('p', 'fine', `${tr('privacy')} ${tr('notOfficial')}`));
    panel.append(body, chatBox);
  }

  function setStatus(key, isError = false, vars) {
    state.status = key ? tr(key, vars) : '';
    state.statusError = isError;
    renderPanel();
  }

  function setStatusText(text, isError = false) {
    state.status = String(text ?? '');
    state.statusError = isError;
    renderPanel();
  }

  // ---------- Form Fields + Visual Pins ----------

  function clearAnnotations() {
    for (const record of state.fields.values()) { record.dot.remove(); record.line.remove(); }
    state.fields.clear();
    for (const pin of state.pins.values()) { pin.dot.remove(); pin.boxEl?.remove(); }
    state.pins.clear();
    state.ui.vbox.hidden = true;
    state.abort?.abort();
    state.abort = new AbortController();
  }

  function bindFields(elements) {
    clearAnnotations();
    const { signal } = state.abort;

    for (const { el: field, field: info } of elements) {
      const dot = el('button', 'dot');
      dot.type = 'button';
      dot.tabIndex = -1;
      dot.append(checkIcon());
      dot.setAttribute('aria-label', mods.i18n.t(state.settings.language, 'dotLabel'));
      const line = el('div', 'line');
      line.hidden = true;
      state.ui.layer.append(dot, line);
      const toggle = info.type === 'radio' || info.type === 'checkbox';
      const anchor = toggle ? (info.type === 'radio' && field.closest('fieldset')) || field.closest('label') || field : field;
      const record = { el: field, anchor, info, guide: null, kind: mods.formats.guessKind(info.label, info.type), problem: null, dot, line, timer: 0 };
      state.fields.set(info.id, record);

      const show = () => openCard(info.id);
      field.addEventListener('focus', show, { signal });
      field.addEventListener('focus', () => chrome.runtime.sendMessage({ type: 'civic:live-focus', id: info.id }).catch(() => {}), { signal });
      field.addEventListener('mouseenter', show, { signal });
      field.addEventListener('mouseleave', () => scheduleClose(), { signal });
      field.addEventListener('blur', () => { runCheck(record); scheduleClose(); }, { signal });
      field.addEventListener('input', () => {
        clearTimeout(record.timer);
        if (record.problem) runCheck(record);
        else record.timer = setTimeout(() => runCheck(record), 700);
      }, { signal });
      dot.addEventListener('mouseenter', show, { signal });
      dot.addEventListener('mouseleave', () => scheduleClose(), { signal });
      dot.addEventListener('click', () => { field.focus({ preventScroll: true }); show(); }, { signal });
    }
    refreshDots();
    place();
  }

  function bindVisualPins(fields, captureOrigin) {
    clearAnnotations();
    const { signal } = state.abort;
    for (const item of fields) {
      if (!item.box) continue;
      const boxEl = el('div', 'vbox');
      const pin = el('button', 'pin', String(item.n));
      pin.type = 'button';
      pin.setAttribute('aria-label', tr('pointLabel', { n: item.n }));
      state.ui.layer.append(boxEl, pin);
      const record = { id: item.id, item, dot: pin, boxEl, captureOrigin, inPdfPage: false };
      state.pins.set(item.id, record);

      const show = () => openPinCard(item.id);
      pin.addEventListener('mouseenter', show, { signal });
      pin.addEventListener('focus', show, { signal });
      pin.addEventListener('mouseleave', () => scheduleClose(), { signal });
      pin.addEventListener('click', show, { signal });
    }
    place();
  }

  /** Attaches pins directly inside a PDF page's `.page-overlay` so they scroll natively with the PDF page. */
  function attachPdfPagePins(overlayEl, fields) {
    state.abort ??= new AbortController();
    const { signal } = state.abort;
    for (const item of fields) {
      if (!item.box) continue;
      const [ymin, xmin, ymax, xmax] = item.box;
      const boxEl = el('div', 'vbox');
      boxEl.style.left = `${(xmin / 10).toFixed(2)}%`;
      boxEl.style.top = `${(ymin / 10).toFixed(2)}%`;
      boxEl.style.width = `${Math.max(1, (xmax - xmin) / 10).toFixed(2)}%`;
      boxEl.style.height = `${Math.max(1, (ymax - ymin) / 10).toFixed(2)}%`;

      const pin = el('button', 'pin', String(item.n));
      pin.type = 'button';
      pin.setAttribute('aria-label', tr('pointLabel', { n: item.n }));
      pin.style.left = `${Math.max(1.5, Math.min(97, xmin / 10)).toFixed(2)}%`;
      pin.style.top = `${Math.max(1.5, Math.min(97, (ymin + ymax) / 20)).toFixed(2)}%`;

      overlayEl.append(boxEl, pin);
      const record = { id: item.id, item, dot: pin, boxEl, inPdfPage: true };
      state.pins.set(item.id, record);

      const show = () => openPinCard(item.id);
      pin.addEventListener('mouseenter', show, { signal });
      pin.addEventListener('focus', show, { signal });
      pin.addEventListener('mouseleave', () => scheduleClose(), { signal });
      pin.addEventListener('click', show, { signal });
    }
  }

  function focusPin(id) {
    const record = state?.pins.get(id);
    if (!record) return;
    record.dot.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    openPinCard(id);
  }

  function runCheck(record) {
    if (!state || !mods.formats.checkedKinds.includes(record.kind)) return;
    const problem = mods.formats.checkFormat(record.kind, record.el.value);
    const changed = problem?.kind !== record.problem?.kind;
    record.problem = problem;
    record.line.hidden = !problem;
    record.line.classList.toggle('warning', problem?.severity === 'warning');
    record.dot.classList.toggle('warn', Boolean(problem));
    place();
    if (changed && state.openId === record.info.id) renderCard(record);
    if (changed && problem && document.activeElement === record.el) openCard(record.info.id);
  }

  function refreshDots() {
    for (const record of state.fields.values()) {
      record.helpful = Boolean(record.guide) || mods.formats.checkedKinds.includes(record.kind);
    }
  }

  function applyGuide(guide) {
    state.guide = guide;
    for (const item of guide.fields ?? []) {
      const record = state.fields.get(item.id);
      if (!record) continue;
      record.guide = item;
      record.kind = item.kind || record.kind;
    }
    refreshDots();
    place();
  }

  // ---------- Card ----------

  function renderCardContent({ titleText, required, showRequiredBadge, originalLabel, problem, guide, fallbackFormTitle }) {
    const { card } = state.ui;
    card.replaceChildren();
    const title = el('h2', '', titleText);
    if (showRequiredBadge) {
      title.append(el('span', required ? 'badge' : 'badge opt', tr(required ? 'required' : 'optional')));
    }
    card.append(title);
    if (originalLabel && originalLabel !== titleText) card.append(el('p', 'meta', `${tr('onTheForm')}: ${originalLabel}`));

    if (problem) {
      card.append(el('div', `problem${problem.severity === 'warning' ? ' warning' : ''}`, tr(`format.${problem.kind}`)));
    }
    const section = (heading, text, extraClass = '') => {
      const box = el('div', `section ${extraClass}`);
      box.append(el('h3', '', heading));
      const p = el('p', '', text);
      box.append(p);
      card.append(box);
      return p;
    };
    if (guide?.whatToWrite) {
      section(guide.kind === 'section' ? tr('meaning') : tr('whatToWrite'), guide.whatToWrite);
    }
    if (guide?.example) {
      const p = section(tr('example'), guide.example);
      p.className = 'example';
      p.append(el('small', '', `(${tr('fictional')})`));
    }
    if (guide?.caution) section(tr('caution'), guide.caution, 'caution');
    if (!guide && state.statusError) card.append(el('p', 'meta', tr('checksOnly')));

    const formName = fallbackFormTitle || document.title || location.hostname;
    const question = tr('askQuestion', { label: titleText, form: formName });
    const ask = el('button', 'ask', tr('ask'));
    ask.type = 'button';
    ask.addEventListener('click', () => {
      closeCard();
      void sendBubbleChat(question, {
        fieldLabel: titleText,
        whatToWrite: guide?.whatToWrite || '',
        caution: guide?.caution || '',
      });
    });
    card.append(ask);
  }

  function renderCard(record) {
    const g = record.guide;
    renderCardContent({
      titleText: g?.translatedLabel || record.info.label,
      required: g?.required ?? record.info.required,
      showRequiredBadge: true,
      originalLabel: g?.translatedLabel ? record.info.label : '',
      problem: record.problem,
      guide: g,
      fallbackFormTitle: state.guide?.formTitle,
    });
  }

  function syncActiveDrawerItem(id) {
    for (const node of state.ui.panel.querySelectorAll('.field-item')) {
      node.classList.toggle('active', node.dataset.fieldId === id);
    }
  }

  function openCard(id) {
    const record = state?.fields.get(id);
    if (!record?.helpful) return;
    clearTimeout(state.closeTimer);
    if (state.openId !== id) {
      state.fields.get(state.openId)?.dot.classList.remove('active');
      const prevPin = state.pins.get(state.openId);
      prevPin?.dot.classList.remove('active');
      prevPin?.boxEl?.classList.remove('active');
      state.openId = id;
      renderCard(record);
    }
    record.dot.classList.add('active');
    state.ui.vbox.hidden = true;
    state.ui.card.hidden = false;
    placeCard();
  }

  function openPinCard(id) {
    const record = state?.pins.get(id);
    if (!record) return;
    clearTimeout(state.closeTimer);
    if (state.openId !== id) {
      state.fields.get(state.openId)?.dot.classList.remove('active');
      const prevPin = state.pins.get(state.openId);
      prevPin?.dot.classList.remove('active');
      prevPin?.boxEl?.classList.remove('active');
      state.openId = id;
      renderCardContent({
        titleText: record.item.translatedLabel || record.item.label,
        required: record.item.required,
        showRequiredBadge: record.item.kind !== 'section',
        originalLabel: record.item.translatedLabel !== record.item.label ? record.item.label : '',
        problem: null,
        guide: record.item,
        fallbackFormTitle: state.contentGuide?.title,
      });
    }
    record.dot.classList.add('active');
    record.boxEl?.classList.add('active');
    syncActiveDrawerItem(id);
    state.ui.card.hidden = false;
    place();
    placeCard();
  }

  function scheduleClose() {
    if (!state) return;
    clearTimeout(state.closeTimer);
    state.closeTimer = setTimeout(() => {
      if (!state || state.hoverCard) return;
      const focused = [...state.fields.values()].find((r) => r.el === document.activeElement);
      if (focused) return openCard(focused.info.id);
      closeCard();
    }, 200);
  }

  function closeCard() {
    if (!state) return;
    state.fields.get(state.openId)?.dot.classList.remove('active');
    const prevPin = state.pins.get(state.openId);
    prevPin?.dot.classList.remove('active');
    prevPin?.boxEl?.classList.remove('active');
    state.openId = undefined;
    syncActiveDrawerItem('');
    state.ui.card.hidden = true;
    state.ui.vbox.hidden = true;
  }

  // ---------- Positioning ----------

  function docScrollLeft() {
    return Math.max(window.scrollX || 0, document.documentElement?.scrollLeft || 0, document.body?.scrollLeft || 0);
  }
  function docScrollTop() {
    return Math.max(window.scrollY || 0, document.documentElement?.scrollTop || 0, document.body?.scrollTop || 0);
  }
  function isRootScroller(el) {
    return !el || el === document.documentElement || el === document.body || el === document.scrollingElement;
  }

  function originRectFor(captureOrigin) {
    if (captureOrigin?.el && captureOrigin.el.isConnected) {
      return captureOrigin.el.getBoundingClientRect();
    }
    const scrollEl = captureOrigin?.scrollEl;
    const useInner = scrollEl && scrollEl.isConnected && !isRootScroller(scrollEl);
    const curLeft = useInner ? scrollEl.scrollLeft : docScrollLeft();
    const curTop = useInner ? scrollEl.scrollTop : docScrollTop();
    const dx = (captureOrigin?.scrollLeft ?? 0) - curLeft;
    const dy = (captureOrigin?.scrollTop ?? 0) - curTop;
    return {
      left: (captureOrigin?.left ?? 0) + dx,
      top: (captureOrigin?.top ?? 0) + dy,
      width: captureOrigin?.width || innerWidth,
      height: captureOrigin?.height || innerHeight,
    };
  }

  function boxScreenRect(box, captureOrigin) {
    const base = originRectFor(captureOrigin);
    const [ymin, xmin, ymax, xmax] = box;
    return {
      left: base.left + (xmin / 1000) * base.width,
      top: base.top + (ymin / 1000) * base.height,
      width: ((xmax - xmin) / 1000) * base.width,
      height: ((ymax - ymin) / 1000) * base.height,
    };
  }

  function place() {
    if (!state) return;
    for (const record of state.fields.values()) {
      const rect = record.el.isConnected ? record.anchor.getBoundingClientRect() : null;
      const onScreen = rect && rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth;
      const showDot = Boolean(onScreen && record.helpful);
      record.dot.style.display = showDot ? '' : 'none';
      if (showDot) {
        const outside = (record.anchor !== record.el && record.anchor.tagName === 'LABEL') || (record.anchor === record.el && (record.info.type === 'checkbox' || record.info.type === 'radio'));
        const inset = outside ? -8 : record.info.type === 'select' ? 34 : 22;
        const x = rect.right - inset;
        const y = record.info.type === 'textarea' ? rect.top + 6 : rect.top + rect.height / 2 - 8;
        record.dot.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      }
      const showLine = Boolean(onScreen && record.problem);
      record.line.style.display = showLine ? '' : 'none';
      if (showLine) {
        record.line.style.width = `${Math.round(rect.width)}px`;
        record.line.style.transform = `translate(${Math.round(rect.left)}px, ${Math.round(rect.bottom + 1)}px)`;
      }
    }

    for (const record of state.pins.values()) {
      if (record.inPdfPage) continue; // positioned natively inside .page-overlay
      const r = boxScreenRect(record.item.box, record.captureOrigin);
      const onScreen = r.width > 0 && r.height > 0 && (r.top + r.height) > 0 && r.top < innerHeight && (r.left + r.width) > 0 && r.left < innerWidth;
      record.dot.style.display = onScreen ? '' : 'none';
      if (record.boxEl) record.boxEl.style.display = onScreen ? '' : 'none';
      if (onScreen) {
        const px = Math.max(12, Math.min(innerWidth - 16, r.left));
        const py = Math.max(12, Math.min(innerHeight - 16, r.top + r.height / 2));
        record.dot.style.transform = `translate(${Math.round(px - 11)}px, ${Math.round(py - 11)}px)`;
        if (record.boxEl) {
          record.boxEl.style.transform = `translate(${Math.round(r.left)}px, ${Math.round(r.top)}px)`;
          record.boxEl.style.width = `${Math.round(Math.max(8, r.width))}px`;
          record.boxEl.style.height = `${Math.round(Math.max(8, r.height))}px`;
          record.boxEl.classList.toggle('active', state.openId === record.id);
        }
      }
    }
    state.ui.vbox.hidden = true;

    placeCard();
  }

  function placeCard() {
    const { card } = state?.ui ?? {};
    if (!card || card.hidden) return;
    const fieldRecord = state?.fields.get(state.openId);
    const pinRecord = state?.pins.get(state.openId);

    let rect;
    if (fieldRecord) {
      if (!fieldRecord.el.isConnected) return closeCard();
      rect = fieldRecord.el.getBoundingClientRect();
    } else if (pinRecord) {
      if (pinRecord.inPdfPage) {
        const target = pinRecord.boxEl?.isConnected ? pinRecord.boxEl : pinRecord.dot;
        const r = target.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) {
          card.style.opacity = '0';
          card.style.pointerEvents = 'none';
          return;
        }
        card.style.opacity = '';
        card.style.pointerEvents = 'auto';
        rect = { left: r.left, top: r.top, bottom: r.bottom };
      } else {
        const r = boxScreenRect(pinRecord.item.box, pinRecord.captureOrigin);
        rect = { left: r.left, top: r.top, bottom: r.top + r.height };
      }
    } else {
      return;
    }

    const width = card.offsetWidth || 340;
    const height = card.offsetHeight || 200;
    const left = Math.max(8, Math.min(rect.left, innerWidth - width - 8));
    const below = rect.bottom + 10;
    const top = below + height <= innerHeight - 8 || rect.top - height - 10 < 8 ? below : rect.top - height - 10;
    card.style.transform = `translate(${Math.round(left)}px, ${Math.round(Math.max(8, top))}px)`;
  }

  let frame = 0;
  const schedulePlace = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; place(); });
  };

  // ---------- Start / stop ----------

  async function ensureSession() {
    await loadModules();
    const settings = await mods.i18n.getSettings();
    if (!state) {
      state = {
        settings,
        ui: createUi(),
        fields: new Map(),
        pins: new Map(),
        mode: 'form',
        guide: null,
        contentGuide: null,
        chatHistory: [],
        chatBusy: false,
        chatContextOverride: null,
        chatRefs: null,
        status: '',
        statusError: false,
      };
      state.ui.fab.addEventListener('click', () => setBubbleCollapsed(!state.ui.collapsed));
      state.ui.card.addEventListener('mouseenter', () => { state.hoverCard = true; clearTimeout(state.closeTimer); });
      state.ui.card.addEventListener('mouseleave', () => { state.hoverCard = false; scheduleClose(); });
      addEventListener('scroll', schedulePlace, { capture: true, passive: true });
      addEventListener('resize', schedulePlace, { passive: true });
      addEventListener('keydown', onKeydown, true);
      state.interval = setInterval(schedulePlace, 600);
      state.observer = new MutationObserver(onMutation);
      state.observer.observe(document.body ?? document.documentElement, {
        childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'],
      });
    }
    state.settings = settings;
    closeCard();
    return settings;
  }

  function readUrlViaXhr(url) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', url, true);
      xhr.responseType = 'arraybuffer';
      xhr.onload = () => {
        if ((xhr.status === 200 || xhr.status === 0) && xhr.response?.byteLength) {
          resolve(new Uint8Array(xhr.response));
        } else {
          reject(new Error(`HTTP ${xhr.status}`));
        }
      };
      xhr.onerror = () => reject(new Error('XHR error'));
      xhr.send();
    });
  }

  function bytesToBase64(bytes) {
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  async function fetchPdfBytes(url) {
    try {
      const bytes = await readUrlViaXhr(url);
      if (bytes.byteLength >= 5) return bytes;
    } catch { /* fall back to fetch */ }
    try {
      const res = await fetch(url, { credentials: 'include' });
      if (res.ok) return new Uint8Array(await res.arrayBuffer());
    } catch { /* fall back to background fetch */ }
    const bg = await chrome.runtime.sendMessage({ type: 'civic:fetch-pdf', url }).catch(() => null);
    if (bg?.ok && bg.base64) {
      const bin = atob(bg.base64);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    return null;
  }

  async function openDedicatedPdfViewer() {
    const url = pdfSourceUrl();
    const bytes = await fetchPdfBytes(url);
    const base64 = bytes && bytes.byteLength <= 18 * 1024 * 1024 ? bytesToBase64(bytes) : undefined;
    const title = clean(document.title, 200);
    const prep = await chrome.runtime.sendMessage({
      type: 'civic:prepare-pdf-embed',
      url,
      title,
      ...(base64 ? { base64 } : {}),
    }).catch(() => null);
    if (!prep?.ok || !prep.viewerUrl || !state) return false;

    const viewerOrigin = new URL(prep.viewerUrl).origin;
    const { pdfFrame, panel, fab } = state.ui;

    let ready = false;
    state.viewerMsgHandler?.();
    const onMsg = (event) => {
      if (event.origin !== viewerOrigin || event.data?.source !== 'civicready-viewer') return;
      if (event.data.type === 'ready') {
        ready = true;
      } else if (event.data.type === 'close') {
        stop();
      }
    };
    window.addEventListener('message', onMsg);
    state.viewerMsgHandler = () => window.removeEventListener('message', onMsg);

    pdfFrame.src = prep.viewerUrl;
    pdfFrame.hidden = false;
    panel.hidden = true;
    fab.hidden = true;

    // If strict page frame-src CSP blocks the embedded extension iframe, open in the same tab instead.
    setTimeout(async () => {
      if (ready || !state || state.ui.pdfFrame.hidden) return;
      const res = await chrome.runtime.sendMessage({
        type: 'civic:open-pdf-viewer',
        url,
        title,
        ...(base64 ? { base64 } : {}),
      }).catch(() => null);
      if (res?.ok) stop();
    }, 2500);

    return true;
  }

  async function captureCleanViewport(targetEl) {
    const cropRect = targetEl && targetEl.isConnected
      ? (() => {
          const r = targetEl.getBoundingClientRect();
          return { left: r.left, top: r.top, width: r.width, height: r.height, viewportWidth: innerWidth, viewportHeight: innerHeight };
        })()
      : undefined;
    const scrollEl = targetEl ? null : findScrollContainer();
    const useInner = scrollEl && !isRootScroller(scrollEl);
    const captureOrigin = targetEl && targetEl.isConnected
      ? { el: targetEl }
      : {
          left: 0,
          top: 0,
          width: innerWidth,
          height: innerHeight,
          scrollEl,
          scrollLeft: useInner ? scrollEl.scrollLeft : docScrollLeft(),
          scrollTop: useInner ? scrollEl.scrollTop : docScrollTop(),
        };

    state.ui.host.style.display = 'none';
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    let capture;
    try {
      capture = await chrome.runtime.sendMessage({ type: 'civic:capture-tab', cropRect });
    } finally {
      if (state?.ui?.host) state.ui.host.style.display = '';
    }
    if (!capture?.ok || !capture.image) {
      throw new Error(capture?.message ?? 'Could not capture the visible tab.');
    }
    return { image: capture.image, captureOrigin };
  }

  function splitIntoParts(text, maxChars = 18_000) {
    if (!text) return [''];
    if (text.length <= maxChars) return [text];
    const parts = [];
    let i = 0;
    while (i < text.length) {
      let end = Math.min(text.length, i + maxChars);
      if (end < text.length) {
        const dot = text.lastIndexOf('. ', end);
        const space = text.lastIndexOf(' ', end);
        if (dot > i + maxChars * 0.6) end = dot + 1;
        else if (space > i + maxChars * 0.6) end = space;
      }
      const chunk = text.slice(i, end).trim();
      if (chunk) parts.push(chunk);
      i = end;
    }
    return parts.length ? parts : [''];
  }

  const PARTS_PER_BATCH = 15;

  async function scanPartsRange(session, startIdx, endIdx) {
    const { token, parts, requestedMode, headings, selection, image, captureOrigin, aggregated, seenKp, seenSteps } = session;
    const totalParts = parts.length;
    for (let idx = startIdx; idx <= endIdx; idx++) {
      if (!state || token !== runToken) return;
      const partNum = idx + 1;
      if (totalParts > 1) {
        setStatus('scanningPart', false, { n: partNum, total: totalParts });
      }
      const textSnippet = parts[idx];
      const payload = {
        mode: requestedMode,
        page: {
          title: clean(document.title, 200),
          host: location.hostname,
          url: `${location.origin}${location.pathname}`.slice(0, 500),
          contentType: document.contentType || '',
          headings,
          ...(idx === 0 && selection ? { selection } : {}),
          ...(textSnippet ? { textSnippet } : {}),
          ...(totalParts > 1 ? { partNumber: partNum, totalParts } : {}),
        },
        ...(idx === 0 && image ? { image } : {}),
      };

      let response;
      try {
        response = await chrome.runtime.sendMessage({ type: 'civic:assist-content', payload });
      } catch (error) {
        response = { ok: false, code: 'EXTENSION', message: String(error) };
      }
      if (!state || token !== runToken) return;
      if (!response?.ok) {
        if (idx === 0) {
          setStatusText(response?.message || tr('serverErrorContent'), true);
          return { ok: false, code: response?.code ?? 'NETWORK', message: response?.message };
        }
        continue;
      }

      const data = response.data;
      if (idx === 0) {
        aggregated.contentType = data.contentType;
        aggregated.title = data.title;
        aggregated.summary = data.summary || '';
      } else if (data.summary && !aggregated.summary.includes(data.summary)) {
        aggregated.summary = `${aggregated.summary}\n\n${data.summary}`.trim().slice(0, 2400);
      }
      if (!aggregated.service && data.service) aggregated.service = data.service;
      for (const kp of data.keyPoints ?? []) {
        const k = `${kp.title}:${kp.detail}`;
        if (!seenKp.has(k)) { seenKp.add(k); aggregated.keyPoints.push(kp); }
      }
      for (const step of data.steps ?? []) {
        if (!seenSteps.has(step)) { seenSteps.add(step); aggregated.steps.push(step); }
      }

      if (idx === 0) {
        const baseN = aggregated.fields.length;
        const numbered = (data.fields ?? []).map((f, fIdx) => ({ ...f, n: baseN + fIdx + 1 }));
        aggregated.fields.push(...numbered);
        const boxedFields = numbered.filter((f) => Array.isArray(f.box));
        if (boxedFields.length && captureOrigin) {
          bindVisualPins(boxedFields, captureOrigin);
        }
      }

      session.nextIndex = idx + 1;
      state.contentGuide = { ...aggregated };
      renderPanel();
    }

    reportLive({
      page: { title: clean(document.title, 200) || aggregated.title, host: location.hostname, headings },
      path: livePath(),
      fields: aggregated.fields.map((f) => ({
        id: f.id,
        label: f.label,
        type: f.kind,
        required: Boolean(f.required),
      })),
      contentGuide: {
        contentType: aggregated.contentType,
        title: aggregated.title,
        summary: aggregated.summary,
        keyPoints: aggregated.keyPoints,
        steps: aggregated.steps,
        service: aggregated.service,
      },
    });

    const boxedCount = aggregated.fields.filter((f) => Array.isArray(f.box)).length;
    if (session.nextIndex < totalParts) {
      setStatus('pausedAtPart', false, { done: session.nextIndex, total: totalParts });
    } else if (boxedCount) {
      setStatus('readyContent', false, { n: boxedCount });
    } else {
      setStatus('readySummaryOnly');
    }
    return { ok: true, count: boxedCount, mode: aggregated.contentType, contentGuide: aggregated };
  }

  async function continueContentParts() {
    const session = state?.pendingParts;
    if (!session || session.nextIndex >= session.parts.length) return;
    const startIdx = session.nextIndex;
    const endIdx = Math.min(session.parts.length - 1, startIdx + PARTS_PER_BATCH - 1);
    await scanPartsRange(session, startIdx, endIdx);
  }

  async function startContentScan(options = {}) {
    await ensureSession();
    const token = ++runToken;
    state.mode = 'content';
    state.guide = null;
    state.contentGuide = null;
    state.pendingParts = null;
    state.ui.pdfFrame.hidden = true;
    state.ui.collapsed = false;
    state.ui.tab = 'guide';
    clearAnnotations();

    const pdf = isPdfPage();
    if (pdf && options.mode !== 'image' && options.mode !== 'selection') {
      const opened = await openDedicatedPdfViewer();
      if (opened) return { ok: true, openedViewer: true, count: 0, mode: 'pdf' };
      if (!state || token !== runToken) return { ok: false, code: 'STALE' };
    }

    const imageTarget = options.mode === 'image' || isImagePage() ? findImageTarget(options.srcUrl) : null;
    const pdfTarget = pdf ? findPdfEmbed() : null;
    const requestedMode = options.mode && options.mode !== 'auto'
      ? options.mode
      : pdf
        ? 'pdf'
        : isImagePage()
          ? 'image'
          : 'webpage';

    const selection = clean(options.selectionText || window.getSelection()?.toString() || '', 4000);
    const headings = readHeadings();
    const fullText = requestedMode === 'pdf' || requestedMode === 'image' ? '' : extractReadableText(300_000);
    const parts = splitIntoParts(fullText, 18_000);
    const needsVisual = Boolean(options.forceVisual || requestedMode === 'pdf' || requestedMode === 'image' || fullText.length < 150);

    chrome.runtime.sendMessage({ type: 'civic:status', active: true }).catch(() => {});
    setStatus(needsVisual ? 'workingVisual' : 'workingContent');

    let image;
    let captureOrigin;
    if (needsVisual) {
      try {
        const captured = await captureCleanViewport(imageTarget ?? pdfTarget);
        image = captured.image;
        captureOrigin = captured.captureOrigin;
      } catch (error) {
        if (!state || token !== runToken) return { ok: false, code: 'STALE' };
        if (!fullText && !selection) {
          setStatus('serverErrorContent', true);
          return { ok: false, code: 'CAPTURE_ERROR', message: String(error) };
        }
      }
    }

    const session = {
      token,
      parts,
      nextIndex: 0,
      requestedMode,
      headings,
      selection,
      image,
      captureOrigin,
      aggregated: {
        contentType: requestedMode === 'image' ? 'image' : 'webpage',
        title: clean(document.title, 200) || 'Page guide',
        summary: '',
        keyPoints: [],
        steps: [],
        service: null,
        fields: [],
      },
      seenKp: new Set(),
      seenSteps: new Set(),
    };
    state.pendingParts = session;

    const firstEnd = Math.min(parts.length - 1, PARTS_PER_BATCH - 1);
    return (await scanPartsRange(session, 0, firstEnd)) ?? { ok: false, code: 'STALE' };
  }

  async function start(options = {}) {
    if (options.forceVisual || (options.mode && options.mode !== 'auto')) {
      return startContentScan(options);
    }
    await ensureSession();
    const token = ++runToken;

    if (isPdfPage() || isImagePage()) {
      return startContentScan({ mode: isPdfPage() ? 'pdf' : 'image', forceVisual: true });
    }

    state.mode = 'form';
    state.guide = null;
    state.contentGuide = null;
    state.ui.pdfFrame.hidden = true;
    state.ui.collapsed = false;
    state.ui.tab = 'guide';

    const { scan, elements } = scanFormPage();
    if (!scan.fields.length) {
      return startContentScan({ mode: 'webpage' });
    }

    bindFields(elements);
    reportLive(scan);
    chrome.runtime.sendMessage({ type: 'civic:status', active: true }).catch(() => {});
    setStatus('working');

    let response;
    try {
      response = await chrome.runtime.sendMessage({ type: 'civic:assist', scan });
    } catch (error) {
      response = { ok: false, code: 'EXTENSION', message: String(error) };
    }
    if (!state || token !== runToken) return { ok: false, code: 'STALE' };
    if (response?.ok) {
      applyGuide(response.data);
      const count = [...state.fields.values()].filter((r) => r.guide).length;
      setStatus('ready', false, { n: count });
      return { ok: true, count, mode: 'form' };
    }
    setStatus('serverError', true);
    return { ok: false, code: response?.code ?? 'NETWORK', count: scan.fields.length };
  }

  function livePath() {
    const hash = location.hash.startsWith('#/') ? location.hash.split('?')[0].slice(0, 120) : '';
    return location.pathname.slice(0, 200) + hash;
  }

  function reportLive(scan, focus = null) {
    chrome.runtime.sendMessage({ type: 'civic:live', scan: { ...scan, path: livePath() }, focus }).catch(() => {});
  }

  function stop() {
    if (!state) return;
    runToken++;
    state.abort?.abort();
    state.observer?.disconnect();
    state.viewerMsgHandler?.();
    clearInterval(state.interval);
    removeEventListener('scroll', schedulePlace, { capture: true });
    removeEventListener('resize', schedulePlace);
    removeEventListener('keydown', onKeydown, true);
    state.ui.host.remove();
    state = null;
    chrome.runtime.sendMessage({ type: 'civic:status', active: false }).catch(() => {});
    chrome.runtime.sendMessage({ type: 'civic:live-stop' }).catch(() => {});
  }

  function onKeydown(event) {
    if (event.key === 'Escape' && state && !state.ui.card.hidden) closeCard();
  }

  let rescanTimer = 0;
  addEventListener('hashchange', () => { if (state) void start(); });

  function onMutation() {
    clearTimeout(rescanTimer);
    rescanTimer = setTimeout(() => {
      if (!state) return;
      if (state.mode === 'form') {
        const fresh = [...document.querySelectorAll('input, select, textarea')]
          .some((node) => !seen.has(node) && !(node instanceof HTMLInputElement && SKIP_TYPES.has(node.type)) && isVisible(node));
        if (fresh) void start();
        else schedulePlace();
      } else {
        schedulePlace();
      }
    }, 1500);
  }

  // ---------- Messages and settings ----------

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === 'civic:hello') {
      sendResponse({ host: location.hostname, active: Boolean(state) });
      return false;
    }
    if (message?.type === 'civic:start') {
      start({ mode: message.mode, forceVisual: Boolean(message.forceVisual) })
        .then(sendResponse, (error) => sendResponse({ ok: false, code: 'ERROR', message: String(error) }));
      return true;
    }
    if (message?.type === 'civic:scan-content') {
      startContentScan({ mode: message.mode ?? 'auto', forceVisual: Boolean(message.forceVisual), srcUrl: message.srcUrl, selectionText: message.selectionText })
        .then(sendResponse, (error) => sendResponse({ ok: false, code: 'ERROR', message: String(error) }));
      return true;
    }
    if (message?.type === 'civic:start-if-host') {
      if (message.host === location.hostname && !state) void start();
      return false;
    }
    if (message?.type === 'civic:stop') {
      stop();
      sendResponse({ ok: true });
    }
    return false;
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !state) return;
    if (changes.language || changes.backendUrl) {
      if (state.mode === 'content') void startContentScan({ mode: 'auto', forceVisual: isPdfPage() || isImagePage() });
      else void start();
    } else if (changes.appUrl) {
      state.settings.appUrl = changes.appUrl.newValue;
      renderPanel();
    }
  });

  chrome.storage.local.get('alwaysHosts').then(({ alwaysHosts }) => {
    if (Array.isArray(alwaysHosts) && alwaysHosts.includes(location.hostname)) void start();
  });
})();
