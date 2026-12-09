import * as React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, Camera, ExternalLink, FileText, Image as ImageIcon, Loader2, Plus, Puzzle, ScanSearch, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { useI18n } from '@/src/lib/i18n';
import { onlineChannelUrl } from '@/src/lib/services/display';
import { fileToPages, isPdf, MAX_PAGES, stitchPages } from '@/src/lib/media/normalizeUpload';
import { CameraCaptureModal } from '@/src/components/ui/camera-capture-modal';
import { Sheet } from '@/src/components/ui/sheet';
import { Tile } from '@/src/components/ui/tile';
import { Button } from '@/src/components/ui/button';
import { StatusPill } from '@/src/components/ui/status-pill';
import type { GovernmentService, ServiceRequirement } from '@/src/types';
import { usePacks } from './PacksContext';
import { itemStatus, pillFor } from './status';
import { currentVersion } from './types';
import { useBlobUrl, useCheck } from './useCheck';

type DraftPage = { id: string; blob: Blob; url: string };
type Busy = null | 'preparing' | 'analyzing' | 'assessing';

/**
 * "Add & check", like a small PDF maker: collect pages from photos, PDFs or the camera, put them in order,
 * then Analyze. One stitched image → one Gemini read → the fix guide for this document.
 */
export function AddDocument({ service, requirement }: { service: GovernmentService; requirement: ServiceRequirement }) {
  const { t, tf } = useI18n();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const { ensurePack, addVersion, packForService } = usePacks();
  const { analyzeVersion, runCheck } = useCheck(service);
  const [pages, setPages] = React.useState<DraftPage[]>([]);
  const [busy, setBusy] = React.useState<Busy>(null);
  const [message, setMessage] = React.useState('');
  const [camera, setCamera] = React.useState(false);
  const [extension, setExtension] = React.useState(false);
  const [replacing, setReplacing] = React.useState(false);
  const photoInput = React.useRef<HTMLInputElement>(null);
  const pdfInput = React.useRef<HTMLInputElement>(null);
  const urls = React.useRef(new Set<string>());
  const portal = onlineChannelUrl(service);

  const pack = packForService(service.id);
  const doc = pack?.documents.find((d) => d.requirementId === requirement.id);
  const version = currentVersion(doc);
  const thumb = useBlobUrl(version?.blobKey);
  const status = itemStatus(pack, requirement.id);
  const openProblems = (pack?.problems ?? []).filter((p) => p.status === 'open' && p.requirementIds.includes(requirement.id));
  const full = pages.length >= MAX_PAGES;

  React.useEffect(() => {
    const made = urls.current;
    return () => made.forEach((u) => URL.revokeObjectURL(u));
  }, []);
  const urlFor = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    urls.current.add(url);
    return url;
  };

  const addFiles = async (files: File[]) => {
    if (!files.length) return;
    setMessage('');
    setBusy('preparing');
    try {
      const next: DraftPage[] = [];
      for (const file of files) {
        if (!file.type.startsWith('image/') && !isPdf(file)) { setMessage(t('add.unsupported')); continue; }
        for (const blob of await fileToPages(file, MAX_PAGES)) next.push({ id: crypto.randomUUID(), blob, url: urlFor(blob) });
      }
      setPages((prev) => {
        const all = [...prev, ...next];
        if (all.length > MAX_PAGES) setMessage(tf('add.tooMany', { max: MAX_PAGES }));
        return all.slice(0, MAX_PAGES);
      });
    } catch {
      setMessage(t('add.failed'));
    } finally {
      setBusy(null);
    }
  };

  const move = (i: number, by: -1 | 1) => setPages((prev) => {
    const j = i + by;
    if (j < 0 || j >= prev.length) return prev;
    const next = [...prev];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });
  const remove = (id: string) => setPages((prev) => prev.filter((p) => p.id !== id));

  const analyze = async () => {
    if (!pages.length) return;
    setMessage('');
    setBusy('preparing');
    try {
      const stitched = await stitchPages(pages.map((p) => p.blob));
      const target = await ensurePack(service.id);
      const added = await addVersion(target.id, requirement.id, stitched.blob, {
        mime: 'image/jpeg', pageCount: stitched.pageCount, width: stitched.width, height: stitched.height,
      });
      setBusy('analyzing');
      await analyzeVersion(target, requirement.id, added);
      setBusy('assessing');
      // Compared with everything added so far: no need to wait for the whole pack.
      const checked = await runCheck(target.id);
      if (!checked) throw new Error(t('add.checkFailed'));
      setPages([]);
      setReplacing(false);
      navigate(`/helper/${service.id}/fix/${requirement.id}`);
    } catch (e) {
      setMessage(tf('add.readFailed', { error: e instanceof Error ? e.message : String(e) }));
    } finally {
      setBusy(null);
    }
  };

  const showTray = !version || replacing || pages.length > 0;
  const fixUrl = `/helper/${service.id}/fix/${requirement.id}`;

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-xl bg-surface-2 px-3 py-2.5 text-sm text-ink-soft">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden />{t('add.consent')}
      </p>

      {version && !showTray && (
        <div className="flex items-center gap-4 rounded-(--radius-card) bg-surface p-4 shadow-soft">
          {thumb ? <img src={thumb} alt={t('add.current')} className="h-28 w-20 shrink-0 rounded-lg object-cover object-top ring-1 ring-line" /> : <div className="h-28 w-20 shrink-0 animate-pulse rounded-lg bg-surface-2" />}
          <div className="min-w-0 flex-1 space-y-2">
            <p className="font-semibold">{t('add.current')} <span className="font-normal text-ink-soft">· {tf('add.pageCount', { count: version.pageCount })}</span></p>
            <StatusPill status={pillFor(status)}>{t(`helper.status.${status.kind}`).replace('{count}', String('count' in status ? status.count : ''))}</StatusPill>
            <div className="flex flex-wrap gap-2 pt-1">
              {openProblems.length > 0 ? (
                <Button size="sm" onClick={() => navigate(fixUrl)}>{tf('add.openFix', { count: openProblems.length })}<ArrowRight className="size-4" aria-hidden /></Button>
              ) : (
                <Button size="sm" variant="soft" onClick={() => navigate(fixUrl)}>{t('add.seeResult')}</Button>
              )}
              <Button size="sm" variant="outline" onClick={() => setReplacing(true)}>{t('add.replace')}</Button>
            </div>
          </div>
        </div>
      )}

      {showTray && (
        <section aria-labelledby="tray-title" className="rounded-(--radius-card) bg-surface p-4 shadow-soft sm:p-5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="tray-title" className="font-semibold">{t('add.trayTitle')}</h2>
            <span className="text-xs text-ink-soft">{tf('add.trayCount', { count: pages.length, max: MAX_PAGES })}</span>
          </div>
          <p className="mt-0.5 text-sm text-ink-soft">{t('add.trayHint')}</p>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Tile icon={<ImageIcon className="size-5" />} title={t('add.photo')} description={t('add.photoHint')} disabled={Boolean(busy) || full} onClick={() => photoInput.current?.click()} />
            <Tile icon={<FileText className="size-5" />} title={t('add.pdf')} description={t('add.pdfHint')} disabled={Boolean(busy) || full} onClick={() => pdfInput.current?.click()} />
            <Tile icon={<Camera className="size-5" />} title={t('add.camera')} description={t('add.cameraHint')} disabled={Boolean(busy) || full} onClick={() => setCamera(true)} />
            <Tile icon={<Puzzle className="size-5" />} title={t('add.extension')} description={t('add.extensionHint')} disabled={!portal} onClick={() => setExtension(true)} />
          </div>
          {(pages.length > 0 || busy === 'preparing') && (
          <ol className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <AnimatePresence initial={false}>
              {pages.map((p, i) => (
                <motion.li
                  key={p.id}
                  layout={!reduce}
                  initial={reduce ? false : { opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduce ? undefined : { opacity: 0, scale: 0.9 }}
                  className="relative overflow-hidden rounded-xl bg-surface-2 ring-1 ring-line"
                >
                  <img src={p.url} alt={tf('add.pageN', { number: i + 1 })} className="aspect-[3/4] w-full object-cover object-top" />
                  <span className="absolute top-1.5 left-1.5 grid size-6 place-items-center rounded-full bg-ink text-xs font-bold text-paper">{i + 1}</span>
                  <button type="button" onClick={() => remove(p.id)} aria-label={tf('add.removePage', { number: i + 1 })} className="absolute top-1.5 right-1.5 grid size-7 cursor-pointer place-items-center rounded-full bg-surface/90 text-ink shadow-soft hover:bg-wrong hover:text-white">
                    <X className="size-4" aria-hidden />
                  </button>
                  {pages.length > 1 && (
                    <div className="absolute inset-x-0 bottom-0 flex justify-between bg-gradient-to-t from-black/45 to-transparent p-1.5">
                      <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={tf('add.moveEarlier', { number: i + 1 })} className="grid size-7 cursor-pointer place-items-center rounded-full bg-surface/90 disabled:invisible"><ArrowLeft className="size-4" aria-hidden /></button>
                      <button type="button" disabled={i === pages.length - 1} onClick={() => move(i, 1)} aria-label={tf('add.moveLater', { number: i + 1 })} className="grid size-7 cursor-pointer place-items-center rounded-full bg-surface/90 disabled:invisible"><ArrowRight className="size-4" aria-hidden /></button>
                    </div>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
            {!full && (
              <li className="grid aspect-[3/4] place-items-center rounded-xl border-2 border-dashed border-line text-center text-sm text-ink-soft">
                {busy === 'preparing' ? <Loader2 className="size-6 animate-spin text-primary" aria-label={t('add.preparing')} /> : (
                  <span className="flex flex-col items-center gap-1 px-2"><Plus className="size-6" aria-hidden />{pages.length ? t('add.addAnother') : t('add.addFirst')}</span>
                )}
              </li>
            )}
          </ol>
          )}

          <input ref={photoInput} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; void addFiles(f); }} />
          <input ref={pdfInput} type="file" accept="application/pdf" className="sr-only" tabIndex={-1} onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; void addFiles(f); }} />

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
            {version && <Button variant="ghost" disabled={Boolean(busy)} onClick={() => { setReplacing(false); setPages([]); }}>{t('add.cancelReplace')}</Button>}
            <Button size="lg" disabled={!pages.length || Boolean(busy)} onClick={() => void analyze()}>
              {busy && busy !== 'preparing' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ScanSearch className="size-4" aria-hidden />}
              {busy === 'analyzing' ? t('add.reading') : busy === 'assessing' ? t('check.assessing') : tf('add.analyze', { count: pages.length })}
            </Button>
          </div>
        </section>
      )}

      {message && <p role="alert" className="rounded-xl bg-wrong-tint px-3 py-2 text-sm text-wrong">{message}</p>}
      {pack && pack.documents.length > 0 && (
        <p className="text-center text-sm"><Link to={`/helper/${service.id}/check`} className="font-semibold text-primary hover:underline">{t('add.checkAll')}</Link></p>
      )}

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
      <Sheet open={extension} onClose={() => setExtension(false)} title={t('add.extensionTitle')}>
        <p className="text-sm">{t('add.extensionSteps')}</p>
        {portal && (
          <a href={portal} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 font-semibold text-primary hover:underline">
            {t('add.openPortal')}<ExternalLink className="size-4" aria-hidden />
          </a>
        )}
      </Sheet>
    </div>
  );
}
