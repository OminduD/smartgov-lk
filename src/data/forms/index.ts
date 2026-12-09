import type { FormMap } from './schema';

/**
 * Reviewed form maps, loaded on demand so they stay out of the main bundle.
 * Only reviewed maps (`<id>.json`) are listed; drafts (`<id>.draft.json`) never ship.
 */
const loaders: Record<string, () => Promise<{ default: unknown }>> = {
  k35a: () => import('./k35a.json'),
  // AI-drafted from the official PDFs and developer-checked against overlays (`reviewed: false`).
  b63: () => import('./b63.json'),
  b63a: () => import('./b63a.json'),
  cr02: () => import('./cr02.json'),
  drp1: () => import('./drp1.json'),
  'passport-lost-complaint': () => import('./passport-lost-complaint.json'),
  'aswesuma-application': () => import('./aswesuma-application.json'),
  'aswesuma-claim': () => import('./aswesuma-claim.json'),
  'aswesuma-form-b': () => import('./aswesuma-form-b.json'),
  b121: () => import('./b121.json'),
  e41: () => import('./e41.json'),
  'marriage-notice': () => import('./marriage-notice.json'),
};

const cache = new Map<string, Promise<FormMap | undefined>>();

export function hasFormMap(id: string | undefined): boolean {
  return Boolean(id && loaders[id]);
}

export function getFormMap(id: string | undefined): Promise<FormMap | undefined> {
  if (!id || !loaders[id]) return Promise.resolve(undefined);
  let pending = cache.get(id);
  if (!pending) {
    pending = loaders[id]().then((m) => m.default as FormMap);
    cache.set(id, pending);
  }
  return pending;
}

export const formMapIds = Object.keys(loaders);
