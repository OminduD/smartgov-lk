import * as React from 'react';
type Language = 'en' | 'si' | 'ta';

/**
 * The live link to the CivicReady browser extension. The extension's content script on this tab relays
 * what the helper reads on the portal tab: the page title, headings and field labels, never what the person
 * types. Messages travel by window.postMessage on this origin only.
 */

export type LiveField = { id: string; label: string; type: string; required: boolean; options?: string[] };
export type LiveContentGuide = {
  contentType: string;
  title: string;
  summary: string;
  keyPoints: { title: string; detail: string }[];
  steps: string[];
  service: { name: string; mandatoryDocuments: string[]; guidePath: string } | null;
};
export type LiveScan = { page: { title: string; host: string; headings: string[] }; path: string; fields: LiveField[]; contentGuide?: LiveContentGuide };
export type LivePage = { tabId: number; scan: LiveScan; focus: string | null; at: number };

export type LiveGuideField = {
  id: string;
  translatedLabel: string;
  whatToWrite: string;
  example: string;
  kind: string;
  required: boolean;
  caution: string;
};
export type LiveGuide = {
  formTitle: string;
  formPurpose: string;
  matchedServiceId: string | null;
  service: { name: string; mandatoryDocuments: string[]; guidePath: string } | null;
  fields: LiveGuideField[];
};

type Extension = 'checking' | 'missing' | 'present';

const isScan = (value: unknown): value is LiveScan => {
  const scan = value as LiveScan | undefined;
  return Boolean(scan && typeof scan.page?.host === 'string' && typeof scan.path === 'string' && Array.isArray(scan.fields));
};

/** Pages open in other tabs with the helper on, newest first. */
export function useLivePortal() {
  const [extension, setExtension] = React.useState<Extension>('checking');
  const [pages, setPages] = React.useState<Map<number, LivePage>>(new Map());

  React.useEffect(() => {
    const hello = () => window.postMessage({ source: 'civicready-app', type: 'live:hello' }, location.origin);
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== location.origin) return;
      const data = event.data as { source?: string; type?: string; [key: string]: unknown };
      if (data?.source !== 'civicready-extension') return;
      if (data.type === 'live:present') {
        setExtension((was) => {
          if (was !== 'present') hello();
          return 'present';
        });
      } else if (data.type === 'live:pages' && Array.isArray(data.pages)) {
        setPages(new Map((data.pages as LivePage[]).filter((p) => isScan(p.scan)).map((p) => [p.tabId, p])));
      } else if (data.type === 'live:page' && typeof data.tabId === 'number' && isScan(data.scan)) {
        const page = { tabId: data.tabId, scan: data.scan, focus: (data.focus as string | null) ?? null, at: Number(data.at) || Date.now() };
        setPages((prev) => new Map(prev).set(page.tabId, page));
      } else if (data.type === 'live:focus' && typeof data.tabId === 'number') {
        setPages((prev) => {
          const page = prev.get(data.tabId as number);
          return page ? new Map(prev).set(page.tabId, { ...page, focus: (data.focus as string | null) ?? null }) : prev;
        });
      } else if (data.type === 'live:gone' && typeof data.tabId === 'number') {
        setPages((prev) => { const next = new Map(prev); next.delete(data.tabId as number); return next; });
      }
    };
    window.addEventListener('message', onMessage);
    hello();
    // The content script may load after this page; ask again for a few seconds, then call it missing.
    const retry = setInterval(hello, 700);
    const giveUp = setTimeout(() => { clearInterval(retry); setExtension((was) => (was === 'checking' ? 'missing' : was)); }, 3500);
    const stopRetry = setInterval(() => { if (document.visibilityState === 'visible') hello(); }, 15_000);
    return () => { window.removeEventListener('message', onMessage); clearInterval(retry); clearTimeout(giveUp); clearInterval(stopRetry); };
  }, []);

  /** Turns the helper on for a portal host (and any tab already open on it). */
  const enable = React.useCallback((host: string) => {
    window.postMessage({ source: 'civicready-app', type: 'live:enable', host }, location.origin);
  }, []);

  const list = React.useMemo(() => [...pages.values()].sort((a, b) => b.at - a.at), [pages]);
  return { extension, pages: list, enable };
}

const guideCache = new Map<string, Promise<LiveGuide>>();

/** Civic AI's plain-language guidance for the fields on a live page, in the app's language. */
export function useLiveGuide(scan: LiveScan | undefined, language: Language) {
  const [state, setState] = React.useState<{ key: string; guide?: LiveGuide; error?: string }>({ key: '' });
  const key = scan?.fields.length && !scan.contentGuide ? JSON.stringify([language, scan.page, scan.fields]) : '';

  React.useEffect(() => {
    if (!scan || !key) return;
    let live = true;
    let work = guideCache.get(key);
    if (!work) {
      work = fetch('/api/assist/form', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ page: scan.page, fields: scan.fields.slice(0, 40), language }),
      }).then(async (response) => {
        const body = await response.json().catch(() => null);
        if (!response.ok || !body?.ok) throw new Error(body?.error?.message ?? `HTTP ${response.status}`);
        return body.data as LiveGuide;
      });
      work.catch(() => guideCache.delete(key));
      guideCache.set(key, work);
    }
    setState({ key });
    work.then(
      (guide) => { if (live) setState({ key, guide }); },
      (error: Error) => { if (live) setState({ key, error: error.message }); },
    );
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  return state.key === key ? state : { key, guide: undefined, error: undefined };
}
