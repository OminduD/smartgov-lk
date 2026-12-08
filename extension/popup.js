import { defaultSettings, getSettings, languages, t } from './lib/i18n.js';

const $ = (id) => /** @type {any} */ (document.getElementById(id));
const languageSelect = $('language');
const helpButton = $('help');
const alwaysBox = $('always');
const status = $('status');
const settingsStatus = $('settings-status');

let settings = await getSettings();
/** @type {{ id: number, host: string } | undefined} */
let page;

function applyStrings() {
  document.documentElement.lang = settings.language;
  for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t(settings.language, node.getAttribute('data-i18n'));
}

function say(key, kind = '', vars) {
  status.textContent = key ? t(settings.language, key, vars) : '';
  status.className = `status ${kind}`;
}

for (const { code, name } of languages) languageSelect.append(new Option(name, code, false, code === settings.language));
$('backendUrl').value = settings.backendUrl;
$('appUrl').value = settings.appUrl;
applyStrings();

// Ask the page's content script which site this is. Chrome pages, the web store and tabs opened before
// the extension was installed have no content script.
const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
try {
  const hello = tab?.id !== undefined ? await chrome.tabs.sendMessage(tab.id, { type: 'civic:hello' }) : undefined;
  if (hello?.host) page = { id: tab.id, host: hello.host };
} catch {
  page = undefined;
}
if (page) {
  alwaysBox.checked = settings.alwaysHosts.includes(page.host);
} else {
  helpButton.disabled = true;
  alwaysBox.disabled = true;
  status.textContent = `${t(settings.language, 'unavailable')} ${t(settings.language, 'reloadPage')}`;
  status.className = 'status error';
}

async function startHelp() {
  if (!page) return;
  helpButton.disabled = true;
  say('working');
  try {
    const result = await chrome.tabs.sendMessage(page.id, { type: 'civic:start' });
    if (result?.ok && result.count > 0) say('ready', 'ok', { n: result.count });
    else if (result?.ok) say('noFields');
    else if (result?.code !== 'STALE') say('serverError', 'error');
  } catch {
    say('reloadPage', 'error');
  } finally {
    helpButton.disabled = false;
  }
}

helpButton.addEventListener('click', startHelp);

languageSelect.addEventListener('change', async () => {
  settings.language = languageSelect.value;
  applyStrings();
  say('');
  await chrome.storage.local.set({ language: settings.language });
});

alwaysBox.addEventListener('change', async () => {
  if (!page) return;
  const hosts = new Set(settings.alwaysHosts);
  if (alwaysBox.checked) hosts.add(page.host);
  else hosts.delete(page.host);
  settings.alwaysHosts = [...hosts];
  await chrome.storage.local.set({ alwaysHosts: settings.alwaysHosts });
  if (alwaysBox.checked) await startHelp();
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
  // Another server needs its own host permission; Chrome only asks inside this click, so ask first.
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
