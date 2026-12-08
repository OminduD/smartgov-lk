import type { FormMap } from './schema';

/**
 * Reviewed form maps, loaded on demand so they stay out of the main bundle.
 * Only reviewed maps (`<id>.json`) are listed; drafts (`<id>.draft.json`) never ship.
 */
const loaders: Record<string, () => Promise<{ default: unknown }>> = {
  k35a: () => import('./k35a.json'),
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
