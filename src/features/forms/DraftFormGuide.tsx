import * as React from 'react';
import { Camera, FileDown, FileText, Image as ImageIcon, Loader2, Plus, RotateCcw } from 'lucide-react';
import { GlassLogoMark } from '@/src/components/ui/glass-logo-button';
import type { FormMap } from '@/src/data/forms/schema';
import { civicApi } from '@/src/lib/api/civicApi';
import { useI18n } from '@/src/lib/i18n';
import { fileToPages, isPdf } from '@/src/lib/media/normalizeUpload';
import { CameraCaptureModal } from '@/src/components/ui/camera-capture-modal';
import { Button } from '@/src/components/ui/button';
import { Tile } from '@/src/components/ui/tile';
import { usePacks } from '@/src/features/packs/PacksContext';
import type { DraftForm } from '@/src/features/packs/types';
import type { GovernmentService, ServiceRequirement, SourceReference } from '@/src/types';
import { FormGuide } from './FormGuide';

const MAX_DRAFT_PAGES = 4;

/** A FormMap built from an AI draft so the normal How-to-fill guide can show it on the user's own pages. */
function draftToMap(draft: DraftForm, service: GovernmentService, requirement: ServiceRequirement): FormMap {
  return {
    id: `draft-${requirement.id}`,
    title: draft.title, titleSi: draft.title, titleTa: draft.title,
    serviceIds: [service.id],
    file: '',
    source: { url: service.officialSources[0]?.url ?? 'https://www.gov.lk', retrievedAt: new Date().toISOString().slice(0, 10) },
    pages: draft.pages.map((p, index) => ({ index, widthPt: p.width, heightPt: p.height })),
    sections: draft.pages.map((_, index) => ({ id: `page-${index}`, title: `Page ${index + 1}`, titleSi: `පිටුව ${index + 1}`, page: index, box: [0, 0, 1000, 1000] })),
    fields: draft.pages.flatMap((p, index) => p.fields.map((f) => ({
      id: f.id, number: f.number, sectionId: `page-${index}`, page: index, box: f.box,
      officialLabel: f.officialLabel, label: f.label, labelSi: f.label, kind: f.kind, required: f.required,
      whatToWrite: f.whatToWrite, whatToWriteSi: f.whatToWrite, example: f.example, freeText: true,
      rules: f.rules, rulesSi: [], commonMistakes: [],
    }))),
  };
}

/**
 * For forms we have not mapped: the person photographs or uploads their own blank copy, Gemini drafts
 * the boxes and instructions page by page, and the usual guide is shown on their pages (marked as a draft).
 */
export function DraftFormGuide({ service, requirement, onCheck, officialPdf, pendingFiles, onPendingUsed }: {
  service: GovernmentService;
  requirement: ServiceRequirement;
  onCheck: () => void;
  /** The department's own blank form, when one is on record: the guide can be built from it in one click. */
  officialPdf?: SourceReference;
  /** Files the person picked on the Where tab, handed over to build the guide here. */
  pendingFiles?: File[];
  onPendingUsed?: () => void;
}) {
  const { t, tf } = useI18n();
  const { packForService, ensurePack, updatePack, putBlob, getBlob } = usePacks();
  const draft = packForService(service.id)?.draftForms?.[requirement.id];
  const [busy, setBusy] = React.useState<string>('');
  const [error, setError] = React.useState('');
  const [camera, setCamera] = React.useState(false);
  const [showExample, setShowExample] = React.useState(true);
  const [images, setImages] = React.useState<Record<number, string>>({});
  const photoInput = React.useRef<HTMLInputElement>(null);
  const pdfInput = React.useRef<HTMLInputElement>(null);

  const keys = draft?.pages.map((p) => p.blobKey).join('|') ?? '';
  React.useEffect(() => {
    if (!draft) { setImages({}); return; }
    let live = true;
    const made: string[] = [];
    void Promise.all(draft.pages.map(async (p, i) => {
      const blob = await getBlob(p.blobKey);
      if (!blob) return null;
      const url = URL.createObjectURL(blob);
      made.push(url);
      return [i, url] as const;
    })).then((entries) => { if (live) setImages(Object.fromEntries(entries.filter((e): e is readonly [number, string] => Boolean(e)))); });
    return () => { live = false; made.forEach((u) => URL.revokeObjectURL(u)); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys, getBlob]);

  const addFiles = async (files: File[]) => {
    setError('');
    try {
      const pages: Blob[] = [];
      for (const file of files) {
        if (!file.type.startsWith('image/') && !isPdf(file)) { setError(t('add.unsupported')); continue; }
        pages.push(...(await fileToPages(file, MAX_DRAFT_PAGES)));
      }
      const pack = await ensurePack(service.id);
      let index = draft?.pages.length ?? 0;
      for (const page of pages) {
        if (index >= MAX_DRAFT_PAGES) break;
        setBusy(tf('draft.reading', { number: index + 1 }));
        const result = await civicApi.draftFormPage(service.id, requirement.id, index, page);
        const bitmap = await createImageBitmap(page);
        const size = { width: bitmap.width, height: bitmap.height };
        bitmap.close();
        const blobKey = await putBlob(page);
        const pageIndex = index;
        await updatePack(pack.id, (p) => {
          const current = p.draftForms?.[requirement.id] ?? { title: result.title, pages: [] };
          const nextPages = [...current.pages];
          nextPages[pageIndex] = { blobKey, ...size, fields: result.fields };
          return { ...p, draftForms: { ...p.draftForms, [requirement.id]: { title: current.title || result.title, pages: nextPages } } };
        });
        index += 1;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy('');
    }
  };

  const loadOfficial = async () => {
    if (!officialPdf) return;
    setError('');
    setBusy(t('draft.fetching'));
    try {
      const res = await fetch(`/api/forms/fetch?${new URLSearchParams({ url: officialPdf.url })}`, { signal: AbortSignal.timeout(30_000) });
      if (!res.ok) {
        const body = await res.json().catch(() => null) as { error?: { message?: string } } | null;
        throw new Error(body?.error?.message ?? t('draft.fetchFailed'));
      }
      const blob = await res.blob();
      await addFiles([new File([blob], 'official-form.pdf', { type: 'application/pdf' })]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy('');
    }
  };

  const pendingKey = pendingFiles?.map((f) => `${f.name}:${f.size}`).join('|') ?? '';
  React.useEffect(() => {
    if (!pendingFiles?.length) return;
    onPendingUsed?.();
    void addFiles(pendingFiles);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingKey]);

  const reset = async () => {
    const pack = await ensurePack(service.id);
    await updatePack(pack.id, (p) => {
      const next = { ...p.draftForms };
      delete next[requirement.id];
      return { ...p, draftForms: next };
    });
  };

  const tiles = (
    <div className="grid grid-cols-3 gap-3">
      <Tile icon={<ImageIcon className="size-5" />} title={t('add.photo')} description={t('draft.photoHint')} disabled={Boolean(busy)} onClick={() => photoInput.current?.click()} />
      <Tile icon={<FileText className="size-5" />} title={t('add.pdf')} description={t('add.pdfHint')} disabled={Boolean(busy)} onClick={() => pdfInput.current?.click()} />
      <Tile icon={<Camera className="size-5" />} title={t('add.camera')} description={t('add.cameraHint')} disabled={Boolean(busy)} onClick={() => setCamera(true)} />
    </div>
  );

  return (
    <div className="space-y-4">
      {!draft && (
        <section className="rounded-(--radius-card) bg-surface p-5 shadow-soft">
          <h2 className="flex items-center gap-2 font-semibold"><GlassLogoMark className="size-5 shrink-0" aria-hidden />{t('draft.title')}</h2>
          <p className="mt-1 text-sm text-ink-soft">{officialPdf ? t('draft.bodyOfficial') : t('draft.body')}</p>
          {officialPdf && (
            <div className="mt-4 rounded-2xl bg-primary-tint p-4">
              <Button size="lg" disabled={Boolean(busy)} onClick={() => void loadOfficial()}>
                <FileDown className="size-5" aria-hidden />{t('draft.loadOfficial')}
              </Button>
              <p className="mt-2 text-xs text-ink-soft">{tf('draft.officialFrom', { title: officialPdf.title })}</p>
            </div>
          )}
          <p className="mt-4 text-sm font-semibold">{officialPdf ? t('draft.orUpload') : t('draft.upload')}</p>
          <div className="mt-2">{tiles}</div>
        </section>
      )}

      {busy && <p role="status" className="flex items-center gap-2 rounded-xl bg-primary-tint px-3 py-2 text-sm text-primary"><Loader2 className="size-4 animate-spin" aria-hidden />{busy}</p>}
      {error && <p role="alert" className="rounded-xl bg-wrong-tint px-3 py-2 text-sm text-wrong">{error}</p>}

      {draft && (
        <>
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-warn-tint px-3 py-2.5 text-sm text-warn">
            <GlassLogoMark className="size-4 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1">{tf('draft.banner', { count: draft.pages.reduce((n, p) => n + p.fields.length, 0) })}</span>
            {draft.pages.length < MAX_DRAFT_PAGES && (
              <Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => photoInput.current?.click()}><Plus className="size-4" aria-hidden />{t('draft.addPage')}</Button>
            )}
            <Button size="sm" variant="ghost" disabled={Boolean(busy)} onClick={() => void reset()}><RotateCcw className="size-4" aria-hidden />{t('draft.reset')}</Button>
          </div>
          <FormGuide
            map={draftToMap(draft, service, requirement)}
            serviceId={service.id}
            showExample={showExample}
            onShowExample={setShowExample}
            onCheck={onCheck}
            pageImages={images}
            noAsk
          />
        </>
      )}

      <input ref={photoInput} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; void addFiles(f); }} />
      <input ref={pdfInput} type="file" accept="application/pdf" className="sr-only" tabIndex={-1} onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; void addFiles(f); }} />
      <CameraCaptureModal
        open={camera}
        onClose={() => setCamera(false)}
        onCapture={(file) => void addFiles([file])}
        labels={{
          title: t('add.camTitle'), capture: t('add.camCapture'), switchCamera: t('add.camSwitch'), cancel: t('add.camCancel'),
          unsupported: t('add.camUnsupported'), permissionDenied: t('add.camDenied'), notFound: t('add.camNotFound'), failed: t('add.camFailed'),
          uploadFallback: t('add.camUpload'),
        }}
      />
    </div>
  );
}
