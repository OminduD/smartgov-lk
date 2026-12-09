// CivicReady service worker: the only part of the extension that talks to the CivicReady server.
// It receives field *labels* from the content script, never values, and caches one answer per page structure.
import { getSettings } from './lib/i18n.js';

/** In-flight requests, so two quick clicks cost one call. */
const pending = new Map();

async function sha256(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * @param {{ page: { title: string, host: string, headings: string[] }, path: string, fields: { id: string, label: string, type: string, required: boolean, options?: string[] }[] }} scan
 */
async function guideFor(scan) {
  const { language, backendUrl } = await getSettings();
  const structure = await sha256(JSON.stringify(scan.fields.map((f) => [f.id, f.label, f.type, f.required, f.options ?? []])));
  const key = `guide:${scan.page.host}${scan.path}:${language}:${structure}`;
  const cached = (await chrome.storage.session.get(key))[key];
  if (cached) return cached;
  if (pending.has(key)) return pending.get(key);

  const work = (async () => {
    const response = await fetch(new URL('/api/assist/form', backendUrl), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ page: scan.page, fields: scan.fields, language }),
      signal: AbortSignal.timeout(60_000),
      credentials: 'omit',
    });
    const body = await response.json().catch(() => null);
    if (!response.ok || !body?.ok) {
      throw Object.assign(new Error(body?.error?.message ?? `HTTP ${response.status}`), { code: body?.error?.code ?? 'SERVER_ERROR' });
    }
    await chrome.storage.session.set({ [key]: body.data });
    return body.data;
  })();
  pending.set(key, work);
  try {
    return await work;
  } finally {
    pending.delete(key);
  }
}

// ---------- Live pages: the CivicReady tab shows the portal page the person has open ----------
// Each portal tab with the helper on reports its labels (never values). CivicReady tabs connect a
// port named 'civic-live' (through the content script relay) and receive every change.

/** Open CivicReady tabs. */
const livePorts = new Set();

/** tabId → { scan, focus, at }. Kept in session storage so a service-worker restart doesn't lose it. */
async function livePages() {
  return (await chrome.storage.session.get('livePages')).livePages ?? {};
}
async function saveLivePages(pages) {
  await chrome.storage.session.set({ livePages: pages });
}
/** Live-page updates run one at a time, so two quick reports can't overwrite each other. */
let liveQueue = Promise.resolve();
function enqueue(work) {
  liveQueue = liveQueue.then(work).catch(() => {});
}
function broadcast(message) {
  for (const port of livePorts) {
    try { port.postMessage(message); } catch { livePorts.delete(port); }
  }
}

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'civic-live') return;
  livePorts.add(port);
  port.onDisconnect.addListener(() => livePorts.delete(port));
  port.onMessage.addListener(async (message) => {
    if (message?.type === 'hello') {
      const pages = await livePages();
      port.postMessage({ type: 'live:pages', pages: Object.entries(pages).map(([tabId, page]) => ({ tabId: Number(tabId), ...page })) });
    } else if (message?.type === 'enable' && typeof message.host === 'string' && /^[a-z0-9.-]{1,253}$/i.test(message.host)) {
      // "Help me on this site": remember the host, and switch on any tab already open there.
      const host = message.host.toLowerCase();
      const { alwaysHosts = [] } = await chrome.storage.local.get('alwaysHosts');
      if (!alwaysHosts.includes(host)) await chrome.storage.local.set({ alwaysHosts: [...alwaysHosts, host] });
      for (const tab of await chrome.tabs.query({})) {
        if (tab.id !== undefined) chrome.tabs.sendMessage(tab.id, { type: 'civic:start-if-host', host }).catch(() => {});
      }
    }
  });
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const pages = await livePages();
  if (!pages[tabId]) return;
  delete pages[tabId];
  await saveLivePages(pages);
  broadcast({ type: 'live:gone', tabId });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'civic:assist') {
    guideFor(message.scan).then(
      (data) => sendResponse({ ok: true, data }),
      (error) => sendResponse({ ok: false, code: error.code ?? 'NETWORK', message: String(error.message ?? error) }),
    );
    return true; // keeps the channel open for the async answer
  }
  const tabId = sender.tab?.id;
  if (tabId !== undefined && message?.type === 'civic:live') {
    enqueue(async () => {
      const pages = await livePages();
      pages[tabId] = { scan: message.scan, focus: message.focus ?? null, at: Date.now() };
      await saveLivePages(pages);
      broadcast({ type: 'live:page', tabId, ...pages[tabId] });
    });
    return false;
  }
  if (tabId !== undefined && message?.type === 'civic:live-focus') {
    enqueue(async () => {
      const pages = await livePages();
      if (!pages[tabId]) return;
      pages[tabId].focus = typeof message.id === 'string' ? message.id : null;
      await saveLivePages(pages);
      broadcast({ type: 'live:focus', tabId, focus: pages[tabId].focus });
    });
    return false;
  }
  if (tabId !== undefined && message?.type === 'civic:live-stop') {
    enqueue(async () => {
      const pages = await livePages();
      delete pages[tabId];
      await saveLivePages(pages);
      broadcast({ type: 'live:gone', tabId });
    });
    return false;
  }
  if (message?.type === 'civic:status' && sender.tab?.id !== undefined) {
    chrome.action.setBadgeBackgroundColor({ tabId: sender.tab.id, color: '#7A243B' });
    chrome.action.setBadgeText({ tabId: sender.tab.id, text: message.active ? 'ON' : '' });
  }
  return false;
});
