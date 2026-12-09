// CivicReady content script. Quiet until the person asks for help on this page (or the site is on their
// "always help" list). It reads field LABELS only, and never sends what anyone types: the format checks
// below read a field's value inside this page, on input events, and the result never leaves the page.
(() => {
  if (window.__civicReadyLoaded) return;
  window.__civicReadyLoaded = true;

  // ---------- On the CivicReady app itself: relay live portal pages to it ----------
  // The app page carries <meta name="civicready-app">. Only its own origin (the app address in the
  // extension's settings, or the local dev addresses) gets the relay. Nothing here reads the app page.
  if (document.querySelector('meta[name="civicready-app"]')) {
    const LOCAL_APPS = ['http://localhost:3000', 'http://127.0.0.1:3000'];
    let port = null;
    const toPage = (message) => window.postMessage({ source: 'civicready-extension', ...message }, location.origin);
    const connect = () => {
      if (port) return port;
      try {
        port = chrome.runtime.connect({ name: 'civic-live' });
      } catch {
        return null; // extension was reloaded: this old content script is orphaned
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
  /** Every control the last scan looked at, so new fields (multi-step forms) can be told apart. */
  let seen = new WeakSet();

  const loadModules = async () => {
    mods ??= {
      formats: await import(chrome.runtime.getURL('lib/formats.js')),
      i18n: await import(chrome.runtime.getURL('lib/i18n.js')),
    };
    return mods;
  };

  // ---------- Reading the form (labels only) ----------

  const clean = (text, max = 120) => String(text ?? '').replace(/\s+/g, ' ').trim().replace(/^[\s*:]+|[\s*:]+$/g, '').slice(0, max);

  /** Text of a node without the text of form controls inside it (a <select> inside a <label> would add its options). */
  function textOf(node) {
    if (!node) return '';
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
    const copy = node.cloneNode(true);
    copy.querySelectorAll('input, select, textarea, script, style, template, option, button').forEach((child) => child.remove());
    return copy.textContent ?? '';
  }

  /** Nearest preceding text, looking at the field's siblings and then up to 2 parent levels. Stops at another field. */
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

  /** Label resolution order: label[for], aria-labelledby, aria-label, wrapping <label>, preceding text, placeholder, name. */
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
    // Pages can opt controls out (the practice form's own demo toolbar does).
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

  function scanPage() {
    const seenRadioGroups = new Set();
    const elements = [];
    seen = new WeakSet();
    for (const el of document.querySelectorAll('input, select, textarea')) {
      if (el instanceof HTMLInputElement && SKIP_TYPES.has(el.type)) continue;
      if (!isVisible(el)) continue; // not marked seen: if it appears later (next step of the form), a rescan picks it up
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
    const headings = [...document.querySelectorAll('h1, h2, h3')].map((h) => clean(textOf(h), 200)).filter(Boolean).slice(0, 8);
    return {
      scan: {
        page: { title: clean(document.title, 200), host: location.hostname, headings },
        path: location.pathname,
        fields: fields.map((f) => f.field),
      },
      elements: fields,
    };
  }

  // ---------- UI (Shadow DOM, so page styles can't leak in or out) ----------

  const CSS_TEXT = `
    :host { all: initial; }
    * { box-sizing: border-box; }
    .ui { font-family: system-ui, "Segoe UI", "Noto Sans Sinhala", "Iskoola Pota", "Noto Sans Tamil", "Latha", Roboto, sans-serif; font-size: 14px; line-height: 1.45; color: #1f1a1c; }
    .layer { position: fixed; inset: 0; pointer-events: none; }
    .dot { position: fixed; left: 0; top: 0; width: 16px; height: 16px; border-radius: 50%; border: 2px solid #fff; background: ${BRAND};
      box-shadow: 0 1px 4px rgba(0,0,0,.35); pointer-events: auto; cursor: pointer; padding: 0; display: grid; place-items: center; transition: transform .1s; }
    .dot svg { width: 9px; height: 9px; }
    .dot.warn { background: #b42318; }
    .dot:hover, .dot.active { box-shadow: 0 0 0 3px rgba(122,36,59,.3), 0 1px 4px rgba(0,0,0,.35); }
    .line { position: fixed; left: 0; top: 0; height: 3px; border-radius: 2px; pointer-events: none;
      background: repeating-linear-gradient(90deg, #d92d20 0 6px, transparent 6px 8px); }
    .line.warning { background: repeating-linear-gradient(90deg, #dc6803 0 6px, transparent 6px 8px); }
    .card { position: fixed; left: 0; top: 0; width: min(320px, calc(100vw - 16px)); background: #fff; border: 1px solid #e4d7db; border-top: 4px solid ${BRAND};
      border-radius: 10px; box-shadow: 0 10px 30px rgba(31,26,28,.18); padding: 12px 14px; pointer-events: auto; max-height: 70vh; overflow: auto; }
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
    .ask { display: inline-block; margin-top: 12px; color: #fff; background: ${BRAND}; text-decoration: none; font-weight: 600; font-size: 13px; padding: 6px 12px; border-radius: 8px; }
    .ask:hover { background: #5f1b2d; }
    .panel { position: fixed; right: 16px; bottom: 16px; width: min(340px, calc(100vw - 32px)); background: #fff; border: 1px solid #e4d7db; border-radius: 12px;
      box-shadow: 0 10px 30px rgba(31,26,28,.2); pointer-events: auto; overflow: hidden; }
    .panel header { display: flex; align-items: center; gap: 8px; background: ${BRAND}; color: #fff; padding: 8px 10px 8px 12px; font-weight: 700; }
    .panel header span { flex: 1; }
    .panel header button { all: unset; cursor: pointer; font-size: 13px; padding: 2px 8px; border-radius: 6px; color: #fff; }
    .panel header button:hover, .panel header button:focus-visible { background: rgba(255,255,255,.18); }
    .panel .body { padding: 10px 12px 12px; max-height: 50vh; overflow: auto; }
    .panel .body[hidden] { display: none; }
    .panel h2 { font-size: 15px; margin: 0 0 4px; }
    .panel p { margin: 0 0 8px; }
    .panel ul { margin: 4px 0 8px; padding-left: 18px; }
    .panel a { color: ${BRAND}; font-weight: 600; }
    .status { color: #6b5d62; }
    .status.error { color: #912018; }
    .fine { font-size: 12px; color: #6b5d62; border-top: 1px solid #eee; padding-top: 8px; margin-top: 8px; }
    .linkbtn { all: unset; cursor: pointer; color: ${BRAND}; font-size: 12px; text-decoration: underline; }
    @media (prefers-reduced-motion: reduce) { .dot { transition: none; } }
  `;

  /** The white check mark inside each dot, built without innerHTML so Trusted Types pages accept it. */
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
    const layer = el('div', 'layer');
    const card = el('div', 'card');
    card.hidden = true;
    card.setAttribute('role', 'dialog');
    const panel = el('aside', 'panel');
    panel.setAttribute('aria-live', 'polite');
    ui.append(layer, card, panel);
    root.append(ui);
    document.documentElement.append(host);
    return { host, layer, card, panel, collapsed: false };
  }

  const tr = (key, vars) => mods.i18n.t(state?.settings.language ?? 'en', key, vars);

  function safeAppUrl(path) {
    try {
      const url = new URL(path, state.settings.appUrl);
      return /^https?:$/.test(url.protocol) ? url.href : undefined;
    } catch {
      return undefined;
    }
  }

  // ---------- Panel ----------

  function renderPanel() {
    const { panel } = state.ui;
    panel.replaceChildren();
    const header = el('header');
    header.append(el('span', '', tr('panelTitle')));
    const toggle = el('button', '', state.ui.collapsed ? '▴' : '▾');
    toggle.setAttribute('aria-label', tr('close'));
    toggle.setAttribute('aria-expanded', String(!state.ui.collapsed));
    toggle.addEventListener('click', () => { state.ui.collapsed = !state.ui.collapsed; renderPanel(); });
    const off = el('button', '', '✕');
    off.setAttribute('aria-label', tr('turnOff'));
    off.title = tr('turnOff');
    off.addEventListener('click', () => stop());
    header.append(toggle, off);
    panel.append(header);

    const body = el('div', 'body');
    body.hidden = state.ui.collapsed;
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
        const href = safeAppUrl(guide.service.guidePath);
        if (href) {
          const link = el('a', '', tr('openGuide'));
          link.href = href;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          body.append(link);
        }
      }
    }
    if (state.status) body.append(el('p', `status${state.statusError ? ' error' : ''}`, state.status));
    body.append(el('p', 'fine', `${tr('privacy')} ${tr('notOfficial')}`));
    panel.append(body);
  }

  function setStatus(key, isError = false, vars) {
    state.status = key ? tr(key, vars) : '';
    state.statusError = isError;
    renderPanel();
  }

  // ---------- Fields ----------

  function bindFields(elements) {
    for (const record of state.fields.values()) { record.dot.remove(); record.line.remove(); }
    state.fields.clear();
    state.abort?.abort();
    state.abort = new AbortController();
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
      // Radios and checkboxes are tiny: their dot sits by the group's box or the option's label instead.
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
        // While typing, wait for a pause; if a problem is already shown, re-check at once so it clears as soon as it's fixed.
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

  /** Runs the on-device check for this field's kind. The value is read here only, and is never stored or sent. */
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

  /** A dot is shown where there is guidance, or (without the server) where an on-device check applies. */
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

  function renderCard(record) {
    const { card } = state.ui;
    card.replaceChildren();
    const g = record.guide;
    const title = el('h2', '', g?.translatedLabel || record.info.label);
    const required = g?.required ?? record.info.required;
    title.append(el('span', required ? 'badge' : 'badge opt', tr(required ? 'required' : 'optional')));
    card.append(title);
    if (g?.translatedLabel && g.translatedLabel !== record.info.label) card.append(el('p', 'meta', `${tr('onTheForm')}: ${record.info.label}`));

    if (record.problem) {
      card.append(el('div', `problem${record.problem.severity === 'warning' ? ' warning' : ''}`, tr(`format.${record.problem.kind}`)));
    }
    const section = (heading, text, extraClass = '') => {
      const box = el('div', `section ${extraClass}`);
      box.append(el('h3', '', heading));
      const p = el('p', '', text);
      box.append(p);
      card.append(box);
      return p;
    };
    if (g?.whatToWrite) section(tr('whatToWrite'), g.whatToWrite);
    if (g?.example) {
      const p = section(tr('example'), g.example);
      p.className = 'example';
      p.append(el('small', '', `(${tr('fictional')})`));
    }
    if (g?.caution) section(tr('caution'), g.caution, 'caution');
    if (!g && state.statusError) card.append(el('p', 'meta', tr('checksOnly')));

    const formName = state.guide?.formTitle || document.title || location.hostname;
    const question = tr('askQuestion', { label: g?.translatedLabel || record.info.label, form: formName });
    const href = safeAppUrl(`/assistant?q=${encodeURIComponent(question)}`);
    if (href) {
      const ask = el('a', 'ask', tr('ask'));
      ask.href = href;
      ask.target = '_blank';
      ask.rel = 'noopener noreferrer';
      card.append(ask);
    }
  }

  function openCard(id) {
    const record = state?.fields.get(id);
    if (!record?.helpful) return;
    clearTimeout(state.closeTimer);
    if (state.openId !== id) {
      state.fields.get(state.openId)?.dot.classList.remove('active');
      state.openId = id;
      renderCard(record);
    }
    record.dot.classList.add('active');
    state.ui.card.hidden = false;
    placeCard();
  }

  function scheduleClose() {
    if (!state) return;
    clearTimeout(state.closeTimer);
    state.closeTimer = setTimeout(() => {
      if (!state || state.hoverCard) return;
      // A focused field keeps its card open; otherwise close.
      const focused = [...state.fields.values()].find((r) => r.el === document.activeElement);
      if (focused) return openCard(focused.info.id);
      closeCard();
    }, 200);
  }

  function closeCard() {
    if (!state) return;
    state.fields.get(state.openId)?.dot.classList.remove('active');
    state.openId = undefined;
    state.ui.card.hidden = true;
  }

  // ---------- Positioning ----------

  function place() {
    if (!state) return;
    for (const record of state.fields.values()) {
      const rect = record.el.isConnected ? record.anchor.getBoundingClientRect() : null;
      const onScreen = rect && rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth;
      const showDot = Boolean(onScreen && record.helpful);
      record.dot.style.display = showDot ? '' : 'none';
      if (showDot) {
        const outside = record.anchor !== record.el && record.anchor.tagName === 'LABEL' || record.anchor === record.el && (record.info.type === 'checkbox' || record.info.type === 'radio');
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
    placeCard();
  }

  function placeCard() {
    const record = state?.fields.get(state.openId);
    const { card } = state?.ui ?? {};
    if (!record || !card || card.hidden) return;
    if (!record.el.isConnected) return closeCard();
    const rect = record.el.getBoundingClientRect();
    const width = card.offsetWidth || 320;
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

  async function start() {
    await loadModules();
    const token = ++runToken;
    const settings = await mods.i18n.getSettings();
    if (!state) {
      state = { settings, ui: createUi(), fields: new Map(), guide: null, status: '', statusError: false };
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
    state.guide = null;
    closeCard();

    const { scan, elements } = scanPage();
    bindFields(elements);
    reportLive(scan);
    chrome.runtime.sendMessage({ type: 'civic:status', active: true }).catch(() => {});
    if (!scan.fields.length) {
      setStatus('noFields');
      return { ok: true, count: 0 };
    }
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
      return { ok: true, count };
    }
    setStatus('serverError', true);
    return { ok: false, code: response?.code ?? 'NETWORK', count: scan.fields.length };
  }

  /** Where this page is, without the query string (it can carry tokens). Hash routes (#/application) are kept. */
  function livePath() {
    const hash = location.hash.startsWith('#/') ? location.hash.split('?')[0].slice(0, 120) : '';
    return location.pathname.slice(0, 200) + hash;
  }

  /** Sends the page's labels (never values) to any open CivicReady tab, through the service worker. */
  function reportLive(scan, focus = null) {
    chrome.runtime.sendMessage({ type: 'civic:live', scan: { ...scan, path: livePath() }, focus }).catch(() => {});
  }

  function stop() {
    if (!state) return;
    runToken++;
    state.abort?.abort();
    state.observer?.disconnect();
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
      // Re-read the form when new fields appear (multi-step forms). Same structure = cached answer.
      const fresh = [...document.querySelectorAll('input, select, textarea')]
        .some((node) => !seen.has(node) && !(node instanceof HTMLInputElement && SKIP_TYPES.has(node.type)) && isVisible(node));
      if (fresh) void start();
      else schedulePlace();
    }, 1500);
  }

  // ---------- Messages and settings ----------

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === 'civic:hello') {
      sendResponse({ host: location.hostname, active: Boolean(state) });
      return false;
    }
    if (message?.type === 'civic:start') {
      start().then(sendResponse, (error) => sendResponse({ ok: false, code: 'ERROR', message: String(error) }));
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
    if (changes.language || changes.backendUrl) void start();
    else if (changes.appUrl) {
      state.settings.appUrl = changes.appUrl.newValue;
      renderPanel();
    }
  });

  chrome.storage.local.get('alwaysHosts').then(({ alwaysHosts }) => {
    if (Array.isArray(alwaysHosts) && alwaysHosts.includes(location.hostname)) void start();
  });
})();
