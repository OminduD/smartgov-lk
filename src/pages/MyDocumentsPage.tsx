import * as React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, FolderOpen, Trash2, X } from 'lucide-react';
import { findService } from '@/src/data/services/registry';
import { useI18n } from '@/src/lib/i18n';
import { serviceName } from '@/src/lib/services/display';
import { usePacks } from '@/src/features/packs/PacksContext';
import { packProgress, itemStatus, pillFor } from '@/src/features/packs/status';
import { useBlobUrl } from '@/src/features/packs/useCheck';
import type { Pack, PackVersion } from '@/src/features/packs/types';
import { ProgressRing } from '@/src/components/ui/progress-ring';
import { StatusPill } from '@/src/components/ui/status-pill';
import { Button } from '@/src/components/ui/button';
import type { Box } from '@/src/types';

const when = (iso: string, language: string) =>
  new Date(iso).toLocaleDateString(language === 'en' ? 'en-GB' : language, { day: 'numeric', month: 'short', year: 'numeric' });

/** §4.7 `/my`: one card per pack, and `/my/:packId`: every document with its versions. Everything stays on this device. */
export default function MyDocumentsPage() {
  const { packId } = useParams();
  return packId ? <PackDetail packId={packId} /> : <PackList />;
}

function PackList() {
  const { t, tf, language } = useI18n();
  const reduce = useReducedMotion();
  const { ready, packs, clearAll } = usePacks();
  const [confirm, setConfirm] = React.useState(false);
  const sorted = [...packs].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).filter((p) => findService(p.serviceId));

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-3xl font-bold">{t('my.title')}</h1>
      <p className="mt-1 text-ink-soft">{t('my.subtitle')}</p>
      {!ready ? null : sorted.length === 0 ? (
        <div className="mt-8 rounded-(--radius-card) bg-surface p-8 text-center shadow-soft">
          <FolderOpen className="mx-auto size-10 text-ink-soft" aria-hidden />
          <p className="mt-3 font-semibold">{t('my.empty')}</p>
          <Link to="/services" className="mt-4 inline-flex items-center gap-1 font-semibold text-primary hover:underline">{t('my.browse')}<ArrowRight className="size-4" aria-hidden /></Link>
        </div>
      ) : (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {sorted.map((pack, i) => {
            const service = findService(pack.serviceId)!.service;
            const progress = packProgress(pack, service);
            return (
              <motion.li key={pack.id} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : i * 0.04 }}>
                <Link to={`/my/${pack.id}`} className="flex items-center gap-4 rounded-(--radius-card) bg-surface p-4 shadow-soft hover:bg-surface-2">
                  <ProgressRing value={pack.lastScore ?? null} size={56} label={t('helper.ready')} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug">{serviceName(service, language)}</p>
                    <p className="text-sm text-ink-soft">{tf('my.progress', { done: progress.done, total: progress.total })}</p>
                    <p className="text-xs text-ink-soft">{tf('my.updated', { date: when(pack.updatedAt, language) })}</p>
                  </div>
                  <ArrowRight className="size-5 text-ink-soft" aria-hidden />
                </Link>
              </motion.li>
            );
          })}
        </ul>
      )}
      {sorted.length > 0 && (
        <div className="mt-8 rounded-(--radius-card) border border-line p-4">
          {!confirm ? (
            <Button variant="ghost" onClick={() => setConfirm(true)}><Trash2 className="size-4" aria-hidden />{t('my.clearAll')}</Button>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm">{t('my.clearConfirm')}</p>
              <Button variant="destructive" onClick={() => { void clearAll(); setConfirm(false); }}>{t('my.clearYes')}</Button>
              <Button variant="ghost" onClick={() => setConfirm(false)}>{t('my.cancel')}</Button>
            </div>
          )}
          <p className="mt-2 text-xs text-ink-soft">{t('my.privacy')}</p>
        </div>
      )}
    </div>
  );
}

function PackDetail({ packId }: { packId: string }) {
  const { t, tf, tc, language } = useI18n();
  const navigate = useNavigate();
  const { ready, getPack, deletePack } = usePacks();
  const [open, setOpen] = React.useState<{ version: PackVersion; boxes: Box[] }>();
  const [confirm, setConfirm] = React.useState(false);
  const pack = getPack(packId);
  const service = pack ? findService(pack.serviceId)?.service : undefined;
  if (!ready) return null;
  if (!pack || !service) {
    return <p className="py-16 text-center font-semibold">{t('my.notFound')} <Link to="/my" className="text-primary underline">{t('my.title')}</Link></p>;
  }
  const docs = pack.documents.filter((d) => d.versions.length);

  return (
    <div className="mx-auto max-w-4xl">
      <Link to="/my" className="text-sm font-semibold text-ink-soft hover:text-ink">← {t('my.title')}</Link>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <h1 className="min-w-0 flex-1 text-2xl font-bold sm:text-3xl">{serviceName(service, language)}</h1>
        <Link to={`/helper/${service.id}`} className="inline-flex h-11 items-center gap-2 rounded-(--radius-control) bg-primary px-5 font-semibold text-primary-ink shadow-soft">{t('my.continue')}<ArrowRight className="size-4" aria-hidden /></Link>
      </div>

      {docs.length === 0 && <p className="mt-6 text-ink-soft">{t('my.noDocs')}</p>}
      <ul className="mt-6 space-y-4">
        {docs.map((doc) => {
          const requirement = service.requirements.find((r) => r.id === doc.requirementId);
          const problems = (pack.problems ?? []).filter((p) => p.requirementIds.includes(doc.requirementId));
          return (
            <li key={doc.id} className="rounded-(--radius-card) bg-surface p-4 shadow-soft">
              <div className="flex items-center justify-between gap-3">
                <p className="font-semibold">{requirement ? tc(requirement.title) : doc.requirementId}</p>
                {(() => {
                  const status = itemStatus(pack, doc.requirementId);
                  const label = status.kind === 'wrong' || status.kind === 'warn' ? tf(`helper.status.${status.kind}`, { count: status.count }) : t(`helper.status.${status.kind}`);
                  return <StatusPill status={pillFor(status)}>{label}</StatusPill>;
                })()}
              </div>
              <ul className="mt-3 flex gap-3 overflow-x-auto pb-1">
                {[...doc.versions].reverse().map((v) => (
                  <li key={v.id} className="shrink-0">
                    <VersionThumb
                      version={v}
                      current={v.id === doc.currentVersionId}
                      onOpen={() => setOpen({ version: v, boxes: v.id === doc.currentVersionId ? problems.flatMap((p) => p.boxes.filter((b) => b.documentId === doc.requirementId).map((b) => b.box)) : [] })}
                      label={when(v.addedAt, language)}
                    />
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>

      <div className="mt-8 rounded-(--radius-card) border border-line p-4">
        {!confirm ? (
          <Button variant="ghost" onClick={() => setConfirm(true)}><Trash2 className="size-4" aria-hidden />{t('my.deletePack')}</Button>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm">{t('my.deleteConfirm')}</p>
            <Button variant="destructive" onClick={() => { void deletePack(pack.id).then(() => navigate('/my')); }}>{t('my.deleteYes')}</Button>
            <Button variant="ghost" onClick={() => setConfirm(false)}>{t('my.cancel')}</Button>
          </div>
        )}
      </div>

      {open && <Viewer version={open.version} boxes={open.boxes} onClose={() => setOpen(undefined)} />}
    </div>
  );
}

function VersionThumb({ version, current, onOpen, label }: { version: PackVersion; current: boolean; onOpen: () => void; label: string }) {
  const { t } = useI18n();
  const url = useBlobUrl(version.blobKey);
  return (
    <button type="button" onClick={onOpen} className="block w-32 rounded-xl border border-line bg-surface-2 p-1 text-left hover:border-primary cursor-pointer">
      {url ? <img src={url} alt="" className="h-36 w-full rounded-lg object-cover object-top" /> : <span className="block h-36 rounded-lg bg-surface" />}
      <span className="mt-1 block px-1 text-xs text-ink-soft">{label}{current && <span className="ml-1 font-semibold text-primary">· {t('my.current')}</span>}</span>
    </button>
  );
}

function Viewer({ version, boxes, onClose }: { version: PackVersion; boxes: Box[]; onClose: () => void }) {
  const { t } = useI18n();
  const url = useBlobUrl(version.blobKey);
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={t('my.viewer')} className="fixed inset-0 z-[60] overflow-auto bg-black/80 p-4" onClick={onClose}>
      <div className="relative mx-auto w-fit" onClick={(e) => e.stopPropagation()}>
        {url && <img src={url} alt="" className="block max-h-[92dvh] w-auto rounded-lg bg-white" />}
        {boxes.map((b, i) => (
          <span key={i} aria-hidden className="absolute rounded border-[3px] border-wrong"
            style={{ top: `${b[0] / 10}%`, left: `${b[1] / 10}%`, height: `${(b[2] - b[0]) / 10}%`, width: `${(b[3] - b[1]) / 10}%` }} />
        ))}
      </div>
      <button type="button" onClick={onClose} aria-label={t('askPanel.close')} className="fixed top-4 right-4 grid size-10 place-items-center rounded-full bg-surface text-ink cursor-pointer"><X className="size-5" aria-hidden /></button>
    </div>
  );
}

export type { Pack };
