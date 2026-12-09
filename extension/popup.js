import { defaultSettings, getSettings, languages, t } from './lib/i18n.js';

const $ = (id) => /** @type {any} */ (document.getElementById(id));
const languageSelect = $('language');
const helpButton = $('help');
const scanVisualButton = $('scan-visual');
const alwaysBox = $('always');
const status = $('status');
const resultBox = $('result');
const settingsStatus = $('settings-status');

let settings = await getSettings();
/** @type {{ id: number, windowId: number, host: string, url: string, hasScript: boolean } | undefined} */
let page;

function applyStrings() {
  document.documentElement.lang = settings.language;
  for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t(settings.language, node.getAttribute('data-i18n'));
}

function say(key, kind = '', vars) {
  status.textContent = key ? t(settings.language, key, vars) : '';
  status.className = `status ${kind}`;
}

function el(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderPopupContentGuide(guide) {
  resultBox.replaceChildren();
  resultBox.hidden = false;
  if (guide.contentType) {
    const pill = el('span', t(settings.language, `contentType.${guide.contentType}`));
    pill.className = 'pill';
    resultBox.append(pill);
  }
  resultBox.append(el('h2', guide.title));
  if (guide.summary) resultBox.append(el('p', guide.summary));
  if (guide.keyPoints?.length) {
    resultBox.append(el('h3', t(settings.language, 'keyPointsHeading')));
    const ul = document.createElement('ul');
    for (const kp of guide.keyPoints) {
      const li = document.createElement('li');
      if (kp.title) li.append(el('strong', `${kp.title}: `));
      li.append(document.createTextNode(kp.detail));
      ul.append(li);
    }
    resultBox.append(ul);
  }
  if (guide.steps?.length) {
    resultBox.append(el('h3', t(settings.language, 'stepsHeading')));
    const ol = document.createElement('ol');
    for (const step of guide.steps) ol.append(el('li', step));
    resultBox.append(ol);
  }
  if (guide.fields?.length) {
    resultBox.append(el('h3', t(settings.language, 'whatToWrite')));
    const ul = document.createElement('ul');
    for (const f of guide.fields.slice(0, 12)) {
      const li = document.createElement('li');
      li.append(el('strong', `${f.translatedLabel || f.label}: `));
      li.append(document.createTextNode(f.whatToWrite + (f.example ? ` (${f.example})` : '')));
      ul.append(li);
    }
    resultBox.append(ul);
  }
  try {
    const askUrl = new URL(`/assistant?q=${encodeURIComponent(t(settings.language, 'askContentQuestion', { form: guide.title }))}`, settings.appUrl);
    if (/^https?:$/.test(askUrl.protocol)) {
      const a = el('a', t(settings.language, 'askPage'));
      a.href = askUrl.href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      resultBox.append(a);
    }
  } catch { /* ignore bad appUrl */ }
}

for (const { code, name } of languages) languageSelect.append(new Option(name, code, false, code === settings.language));
$('backendUrl').value = settings.backendUrl;
$('appUrl').value = settings.appUrl;
applyStrings();

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const tabUrl = tab?.url ?? '';
const isRestrictedBrowserPage = !tabUrl || /^(chrome|chrome-extension|edge|about|devtools):/i.test(tabUrl);

async function probeTab() {
  if (tab?.id === undefined || isRestrictedBrowserPage) return undefined;
  try {
    const hello = await chrome.tabs.sendMessage(tab.id, { type: 'civic:hello' });
    if (hello) return { id: tab.id, windowId: tab.windowId, host: hello.host || '', url: tabUrl, hasScript: true };
  } catch { /* not injected yet */ }
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
    const hello = await chrome.tabs.sendMessage(tab.id, { type: 'civic:hello' });
    if (hello) return { id: tab.id, windowId: tab.windowId, host: hello.host || '', url: tabUrl, hasScript: true };
  } catch { /* file:// without file permission or blocked origin */ }
  if (tab.windowId !== undefined) {
    let host = '';
    try { host = new URL(tabUrl).hostname; } catch { /* file:// */ }
    return { id: tab.id, windowId: tab.windowId, host, url: tabUrl, hasScript: false };
  }
  return undefined;
}

page = await probeTab();
if (page) {
  if (page.host && page.hasScript) {
    alwaysBox.checked = settings.alwaysHosts.includes(page.host);
  } else {
    alwaysBox.disabled = true;
  }
} else {
  helpButton.disabled = true;
  scanVisualButton.disabled = true;
  alwaysBox.disabled = true;
  status.textContent = t(settings.language, 'unavailable');
  status.className = 'status error';
}

async function runAssist({ forceVisual = false } = {}) {
  if (!page) return;
  helpButton.disabled = true;
  scanVisualButton.disabled = true;
  resultBox.hidden = true;
  say(forceVisual ? 'workingVisual' : 'workingContent');
  try {
    if (page.hasScript) {
      const result = await chrome.tabs.sendMessage(page.id, { type: 'civic:start', forceVisual });
      if (result?.ok && result.openedViewer) {
        window.close();
        return;
      }
      if (result?.ok && result.mode === 'form' && result.count > 0) say('ready', 'ok', { n: result.count });
      else if (result?.ok && result.count > 0) say('readyContent', 'ok', { n: result.count });
      else if (result?.ok) say('readySummaryOnly', 'ok');
      else if (result?.code !== 'STALE') say(result?.mode ? 'serverErrorContent' : 'serverError', 'error');
    } else if (/\.pdf([?#].*)?$/i.test(page.url)) {
      await chrome.runtime.sendMessage({ type: 'civic:open-pdf-viewer', url: page.url, title: tab?.title ?? '', tabId: page.id });
      window.close();
    } else {
      const response = await chrome.runtime.sendMessage({
        type: 'civic:capture-and-assist',
        windowId: page.windowId,
        mode: /\.pdf([?#].*)?$/i.test(page.url) ? 'pdf' : 'auto',
        page: { title: tab?.title ?? '', host: page.host, url: page.url.slice(0, 500) },
      });
      if (response?.ok && response.data) {
        say('readySummaryOnly', 'ok');
        renderPopupContentGuide(response.data);
      } else {
        status.textContent = response?.message || t(settings.language, 'serverErrorContent');
        status.className = 'status error';
      }
    }
  } catch {
    say('reloadPage', 'error');
  } finally {
    helpButton.disabled = false;
    scanVisualButton.disabled = false;
  }
}

helpButton.addEventListener('click', () => runAssist({ forceVisual: false }));
scanVisualButton.addEventListener('click', () => runAssist({ forceVisual: true }));

languageSelect.addEventListener('change', async () => {
  settings.language = languageSelect.value;
  applyStrings();
  say('');
  await chrome.storage.local.set({ language: settings.language });
});

alwaysBox.addEventListener('change', async () => {
  if (!page?.host) return;
  const hosts = new Set(settings.alwaysHosts);
  if (alwaysBox.checked) hosts.add(page.host);
  else hosts.delete(page.host);
  settings.alwaysHosts = [...hosts];
  await chrome.storage.local.set({ alwaysHosts: settings.alwaysHosts });
  if (alwaysBox.checked) await runAssist({ forceVisual: false });
});

const defaultBackendOrigins = new Set(['http://127.0.0.1:3001', 'http://localhost:3001']);

function parseHttpUrl(value) {
  try {
    const url = new URL(String(value).trim());
    return /^https?:$/.test(url.protocol) ? url.origin : undefined;
  } catch {
    return undefined;
  }
}

$('settings-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const backendUrl = parseHttpUrl($('backendUrl').value || defaultSettings.backendUrl);
  const appUrl = parseHttpUrl($('appUrl').value || defaultSettings.appUrl);
  if (!backendUrl || !appUrl) {
    settingsStatus.textContent = t(settings.language, 'invalidUrl');
    settingsStatus.className = 'status error';
    return;
  }
  if (!defaultBackendOrigins.has(backendUrl)) {
    const granted = await chrome.permissions.request({ origins: [`${backendUrl}/*`] }).catch(() => false);
    if (!granted) {
      settingsStatus.textContent = t(settings.language, 'permissionDenied');
      settingsStatus.className = 'status error';
      return;
    }
  }
  settings = { ...settings, backendUrl, appUrl };
  $('backendUrl').value = backendUrl;
  $('appUrl').value = appUrl;
  await chrome.storage.local.set({ backendUrl, appUrl });
  settingsStatus.textContent = t(settings.language, 'saved');
  settingsStatus.className = 'status ok';
});
