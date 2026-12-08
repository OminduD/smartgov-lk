import * as React from 'react';
import { clear, createStore, del, get, set, values } from 'idb-keyval';
import type { Problem } from '@/src/types';
import { currentVersion, type Pack, type PackVersion } from './types';

// Two databases because idb-keyval creates exactly one object store per database.
const packStore = typeof indexedDB === 'undefined' ? undefined : createStore('civicready-packs', 'packs');
const blobStore = typeof indexedDB === 'undefined' ? undefined : createStore('civicready-blobs', 'blobs');

const uuid = () => crypto.randomUUID();
const nowIso = () => new Date().toISOString();

interface PacksValue {
  ready: boolean;
  /** Most recently updated first. */
  packs: Pack[];
  getPack: (id: string) => Pack | undefined;
  /** Latest pack for a service, if any. */
  packForService: (serviceId: string) => Pack | undefined;
  /** Returns the service's latest pack, creating one on first visit. */
  ensurePack: (serviceId: string, defaults?: Record<string, string>) => Promise<Pack>;
  upsertPack: (pack: Pack) => Promise<void>;
  updatePack: (id: string, patch: (pack: Pack) => Pack) => Promise<Pack | undefined>;
  addVersion: (packId: string, requirementId: string, blob: Blob, meta: Omit<PackVersion, 'id' | 'blobKey' | 'addedAt' | 'status'> & Partial<Pick<PackVersion, 'status'>>) => Promise<PackVersion>;
  setProblems: (packId: string, problems: Problem[], score?: number) => Promise<void>;
  updateVersion: (packId: string, requirementId: string, versionId: string, patch: Partial<PackVersion>) => Promise<Pack | undefined>;
  getBlob: (key: string) => Promise<Blob | undefined>;
  putBlob: (blob: Blob) => Promise<string>;
  deletePack: (id: string) => Promise<void>;
  clearAll: () => Promise<void>;
}

const PacksContext = React.createContext<PacksValue | undefined>(undefined);

const byRecent = (a: Pack, b: Pack) => b.updatedAt.localeCompare(a.updatedAt);

export function PacksProvider({ children }: { children: React.ReactNode }) {
  const [packs, setPacks] = React.useState<Pack[]>([]);
  const [ready, setReady] = React.useState(false);
  const packsRef = React.useRef<Pack[]>([]);
  packsRef.current = packs;

  React.useEffect(() => {
    if (!packStore) { setReady(true); return; }
    values<Pack>(packStore)
      .then((stored) => setPacks(stored.filter((p) => p && typeof p.id === 'string').sort(byRecent)))
      .catch(() => { /* Private mode without IndexedDB: packs live in memory for this visit. */ })
      .finally(() => setReady(true));
  }, []);

  const write = React.useCallback(async (pack: Pack) => {
    const next = [pack, ...packsRef.current.filter((p) => p.id !== pack.id)].sort(byRecent);
    packsRef.current = next;
    setPacks(next);
    if (packStore) await set(pack.id, pack, packStore).catch(() => undefined);
  }, []);

  const getPack = React.useCallback((id: string) => packsRef.current.find((p) => p.id === id), []);
  const packForService = React.useCallback((serviceId: string) => packsRef.current.find((p) => p.serviceId === serviceId), []);

  const upsertPack = React.useCallback((pack: Pack) => write({ ...pack, updatedAt: nowIso() }), [write]);

  const updatePack = React.useCallback(async (id: string, patch: (pack: Pack) => Pack) => {
    const existing = packsRef.current.find((p) => p.id === id);
    if (!existing) return undefined;
    const next = { ...patch(existing), updatedAt: nowIso() };
    await write(next);
    return next;
  }, [write]);

  const ensurePack = React.useCallback(async (serviceId: string, defaults: Record<string, string> = {}) => {
    const existing = packsRef.current.find((p) => p.serviceId === serviceId);
    if (existing) return existing;
    const at = nowIso();
    const pack: Pack = { id: uuid(), serviceId, answers: defaults, createdAt: at, updatedAt: at, documents: [], problems: [], letters: [] };
    await write(pack);
    return pack;
  }, [write]);

  const putBlob = React.useCallback(async (blob: Blob) => {
    const key = uuid();
    if (blobStore) await set(key, blob, blobStore);
    else memoryBlobs.set(key, blob);
    return key;
  }, []);

  const getBlob = React.useCallback(async (key: string) => {
    if (!blobStore) return memoryBlobs.get(key);
    return get<Blob>(key, blobStore).catch(() => undefined);
  }, []);

  const addVersion: PacksValue['addVersion'] = React.useCallback(async (packId, requirementId, blob, meta) => {
    const blobKey = await putBlob(blob);
    const version: PackVersion = { status: 'pending_review', ...meta, id: uuid(), blobKey, addedAt: nowIso() };
    await updatePack(packId, (pack) => {
      const existing = pack.documents.find((d) => d.requirementId === requirementId);
      const documents = existing
        ? pack.documents.map((d) => (d.id === existing.id ? { ...d, versions: [...d.versions, version], currentVersionId: version.id } : d))
        : [...pack.documents, { id: uuid(), requirementId, versions: [version], currentVersionId: version.id }];
      return { ...pack, documents };
    });
    return version;
  }, [putBlob, updatePack]);

  const setProblems = React.useCallback(async (packId: string, problems: Problem[], score?: number) => {
    await updatePack(packId, (pack) => ({
      ...pack,
      problems,
      ...(score === undefined ? {} : { lastScore: score, lastAssessedAt: nowIso() }),
    }));
  }, [updatePack]);

  const updateVersion = React.useCallback((packId: string, requirementId: string, versionId: string, patch: Partial<PackVersion>) =>
    updatePack(packId, (pack) => ({
      ...pack,
      documents: pack.documents.map((d) => (d.requirementId !== requirementId ? d : { ...d, versions: d.versions.map((v) => (v.id === versionId ? { ...v, ...patch } : v)) })),
    })), [updatePack]);

  const deletePack = React.useCallback(async (id: string) => {
    const pack = packsRef.current.find((p) => p.id === id);
    const next = packsRef.current.filter((p) => p.id !== id);
    packsRef.current = next;
    setPacks(next);
    if (!pack) return;
    const blobKeys = [...pack.documents.flatMap((d) => d.versions.map((v) => v.blobKey)), ...pack.letters.map((l) => l.blobKey)];
    if (packStore) await del(id, packStore).catch(() => undefined);
    for (const key of blobKeys) {
      if (blobStore) await del(key, blobStore).catch(() => undefined);
      memoryBlobs.delete(key);
    }
  }, []);

  const clearAll = React.useCallback(async () => {
    packsRef.current = [];
    setPacks([]);
    memoryBlobs.clear();
    if (packStore) await clear(packStore).catch(() => undefined);
    if (blobStore) await clear(blobStore).catch(() => undefined);
  }, []);

  const value = React.useMemo<PacksValue>(() => ({
    ready, packs, getPack, packForService, ensurePack, upsertPack, updatePack, addVersion, setProblems, updateVersion, getBlob, putBlob, deletePack, clearAll,
  }), [ready, packs, getPack, packForService, ensurePack, upsertPack, updatePack, addVersion, setProblems, updateVersion, getBlob, putBlob, deletePack, clearAll]);

  return <PacksContext.Provider value={value}>{children}</PacksContext.Provider>;
}

const memoryBlobs = new Map<string, Blob>();

export function usePacks(): PacksValue {
  const ctx = React.useContext(PacksContext);
  if (!ctx) throw new Error('usePacks must be used within a PacksProvider');
  return ctx;
}

export { currentVersion };
