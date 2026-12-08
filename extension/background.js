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

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'civic:assist') {
    guideFor(message.scan).then(
      (data) => sendResponse({ ok: true, data }),
      (error) => sendResponse({ ok: false, code: error.code ?? 'NETWORK', message: String(error.message ?? error) }),
    );
    return true; // keeps the channel open for the async answer
  }
  if (message?.type === 'civic:status' && sender.tab?.id !== undefined) {
    chrome.action.setBadgeBackgroundColor({ tabId: sender.tab.id, color: '#7A243B' });
    chrome.action.setBadgeText({ tabId: sender.tab.id, text: message.active ? 'ON' : '' });
  }
  return false;
});
