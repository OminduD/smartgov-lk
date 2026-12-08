import * as React from 'react';
import { findService, registerDiscoveredService, type ServiceDefinition } from '@/src/data/services/registry';
import { civicApi, type SerialisedDefinition } from '@/src/lib/api/civicApi';

const KEY = 'civicready.discovered.v1';

function hydrate(d: SerialisedDefinition): ServiceDefinition {
  return { ...d, aliases: d.aliases.map((a) => new RegExp(a, 'iu')) };
}

function readSaved(): SerialisedDefinition[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as SerialisedDefinition[]; } catch { return []; }
}

/** Registers helpers Civic AI built earlier on this device, so links to them keep working offline. */
export function restoreDiscoveredServices() {
  for (const d of readSaved()) registerDiscoveredService(hydrate(d));
}

/** Keeps a newly built helper on this device and makes it routable straight away. */
export function rememberDiscoveredService(d: SerialisedDefinition) {
  registerDiscoveredService(hydrate(d));
  const rest = readSaved().filter((x) => x.service.id !== d.service.id);
  try { localStorage.setItem(KEY, JSON.stringify([d, ...rest].slice(0, 20))); } catch { /* storage full: still works this session */ }
}

export const isDiscoveredId = (id: string | undefined) => Boolean(id?.startsWith('ai-'));

/**
 * Makes sure a Civic-AI-built helper is registered before a page looks it up: from this device first,
 * then from the server. Reviewed services are ready immediately.
 */
export function useServiceReady(serviceId: string | undefined): 'ready' | 'loading' | 'missing' {
  const [, bump] = React.useReducer((n: number) => n + 1, 0);
  const known = Boolean(findService(serviceId));
  const shouldFetch = !known && isDiscoveredId(serviceId);
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => {
    if (!shouldFetch || !serviceId) return;
    let live = true;
    civicApi.discoveredService(serviceId)
      .then((d) => { if (live) { rememberDiscoveredService(d); bump(); } })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [shouldFetch, serviceId]);
  if (known) return 'ready';
  return shouldFetch && !failed ? 'loading' : 'missing';
}
