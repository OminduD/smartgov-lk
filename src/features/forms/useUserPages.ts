import * as React from 'react';
import { civicApi } from '@/src/lib/api/civicApi';
import { fileToPages } from '@/src/lib/media/normalizeUpload';
import { usePacks } from '@/src/features/packs/PacksContext';
import type { UserPage } from '@/src/data/forms/transform';

/** The user's own copies of form pages: upload → Gemini locates the boxes → the guide is laid onto their page. */
export function useUserPages(serviceId: string, formId: string | undefined) {
  const { packForService, ensurePack, updatePack, putBlob, getBlob } = usePacks();
  const stored = formId ? packForService(serviceId)?.formPages?.[formId] : undefined;
  const [images, setImages] = React.useState<Record<number, string>>({});
  const [busyPage, setBusyPage] = React.useState<number | null>(null);
  const [error, setError] = React.useState('');

  const keys = stored ? Object.entries(stored).map(([page, p]) => `${page}:${p.blobKey}`).join('|') : '';
  React.useEffect(() => {
    if (!stored) { setImages({}); return; }
    let live = true;
    const made: string[] = [];
    void Promise.all(Object.entries(stored).map(async ([page, p]) => {
      const blob = await getBlob(p.blobKey);
      if (!blob) return null;
      const url = URL.createObjectURL(blob);
      made.push(url);
      return [Number(page), url] as const;
    })).then((entries) => { if (live) setImages(Object.fromEntries(entries.filter((e): e is readonly [number, string] => Boolean(e)))); });
    return () => { live = false; made.forEach((u) => URL.revokeObjectURL(u)); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys, getBlob]);

  const pages: Record<number, UserPage> | undefined = stored;

  const replace = async (pageIndex: number, file: File) => {
    if (!formId) return;
    setError('');
    setBusyPage(pageIndex);
    try {
      const [page] = await fileToPages(file, 1);
      const bitmap = await createImageBitmap(page);
      const size = { width: bitmap.width, height: bitmap.height };
      bitmap.close();
      const transform = await civicApi.locateFormPage(formId, pageIndex, page);
      const blobKey = await putBlob(page);
      const pack = await ensurePack(serviceId);
      await updatePack(pack.id, (p) => ({
        ...p,
        formPages: { ...p.formPages, [formId]: { ...p.formPages?.[formId], [pageIndex]: { ...size, transform: { x: transform.x, y: transform.y }, blobKey } } },
      }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyPage(null);
    }
  };

  const reset = async (pageIndex: number) => {
    if (!formId) return;
    const pack = await ensurePack(serviceId);
    await updatePack(pack.id, (p) => {
      const next = { ...p.formPages?.[formId] };
      delete next[pageIndex];
      return { ...p, formPages: { ...p.formPages, [formId]: next } };
    });
  };

  return { pages, images, replace, reset, busyPage, error };
}
