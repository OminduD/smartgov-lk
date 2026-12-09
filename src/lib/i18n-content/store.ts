import { contentKey } from './key';

/**
 * Translations of content (service text, form guidance, AI-built helpers) into Sinhala and Tamil.
 * 1. Reviewed static dictionaries (src/data/i18n/content.<lang>.json), loaded on first use.
 * 2. Anything missing is translated by the server (Gemini, cached) in small batches and remembered on this device.
 * Until a translation arrives the English text is shown, never a blank.
 */
type Lang = 'si' | 'ta';
const STORE = (l: Lang) => `civicready.tc.v1.${l}`;
const MAX_REMEMBERED = 3000;

const dictionaries: Partial<Record<Lang, Record<string, string>>> = {};
const loading: Partial<Record<Lang, Promise<void>>> = {};
const remembered: Record<Lang, Record<string, string>> = { si: read('si'), ta: read('ta') };
const pending: Record<Lang, Map<string, string>> = { si: new Map(), ta: new Map() };
const gaveUp = new Set<string>();
const timers: Partial<Record<Lang, ReturnType<typeof setTimeout>>> = {};
const listeners = new Set<() => void>();
let version = 0;

function read(l: Lang): Record<string, string> {
  try { return typeof localStorage === 'undefined' ? {} : JSON.parse(localStorage.getItem(STORE(l)) ?? '{}'); } catch { return {}; }
}
function persist(l: Lang) {
  try {
    const entries = Object.entries(remembered[l]);
    const kept = entries.length > MAX_REMEMBERED ? Object.fromEntries(entries.slice(-MAX_REMEMBERED)) : remembered[l];
    remembered[l] = kept;
    localStorage.setItem(STORE(l), JSON.stringify(kept));
  } catch { /* full or unavailable: still works this session */ }
}
function notify() {
  version += 1;
  listeners.forEach((fn) => fn());
}
export function subscribeContent(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
export const contentVersion = () => version;

function ensureDictionary(l: Lang) {
  loading[l] ??= (l === 'si' ? import('@/src/data/i18n/content.si.json') : import('@/src/data/i18n/content.ta.json'))
    .then((m) => { dictionaries[l] = m.default as Record<string, string>; notify(); })
    .catch(() => { dictionaries[l] = {}; });
  return loading[l];
}

async function flush(l: Lang) {
  timers[l] = undefined;
  const batch = [...pending[l].entries()].slice(0, 40);
  batch.forEach(([k]) => pending[l].delete(k));
  if (!batch.length) return;
  try {
    const res = await fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: l, texts: batch.map(([, text]) => text) }),
      signal: AbortSignal.timeout(60_000),
    });
    const body = await res.json() as { ok?: boolean; data?: { translations: string[] } };
    if (!res.ok || !body.ok || !body.data) throw new Error('translate failed');
    body.data.translations.forEach((tr, i) => { if (tr?.trim()) remembered[l][batch[i][0]] = tr; });
    persist(l);
    notify();
  } catch {
    batch.forEach(([k]) => gaveUp.add(`${l}:${k}`));
  }
  if (pending[l].size) schedule(l);
}
function schedule(l: Lang) {
  if (typeof window === 'undefined' || timers[l]) return;
  timers[l] = setTimeout(() => void flush(l), 120);
}

/** The text in `language` (English unchanged). Missing translations are fetched in the background. */
export function tc(text: string, language: string): string;
export function tc(text: string | undefined, language: string): string | undefined;
export function tc(text: string | undefined, language: string): string | undefined {
  if (!text || (language !== 'si' && language !== 'ta')) return text;
  const l = language as Lang;
  const key = contentKey(text);
  const hit = dictionaries[l]?.[key] ?? remembered[l][key];
  if (hit) return hit;
  if (!dictionaries[l]) { void ensureDictionary(l); return text; }
  if (!gaveUp.has(`${l}:${key}`) && !pending[l].has(key) && /[A-Za-z]{3}/.test(text)) {
    pending[l].set(key, text);
    schedule(l);
  }
  return text;
}
