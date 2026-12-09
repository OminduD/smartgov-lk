import * as React from 'react';
import { Maximize2, X } from 'lucide-react';
import type { Sample } from '@/src/data/samples';
import { useI18n } from '@/src/lib/i18n';

/** "What it looks like": a fictional, watermarked sample with notes for its numbered markers. Click to enlarge. */
export function SampleCard({ sample }: { sample: Sample }) {
  const { t, tc } = useI18n();
  const [zoom, setZoom] = React.useState(false);
  React.useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setZoom(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoom]);
  return (
    <section className="rounded-(--radius-card) bg-surface p-5 shadow-soft">
      <h2 className="font-semibold">{t('sample.title')}</h2>
      <div className="mt-3 grid gap-4 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-start">
        <button type="button" onClick={() => setZoom(true)} className="group relative overflow-hidden rounded-xl border border-line bg-surface-2 cursor-zoom-in" aria-label={`${sample.alt} — ${t('sample.enlarge')}`}>
          <img src={sample.src} alt={tc(sample.alt)} className="max-h-80 w-full object-contain" loading="lazy" />
          <span className="absolute right-2 bottom-2 grid size-8 place-items-center rounded-full bg-surface/90 text-ink-soft shadow-soft group-hover:text-ink"><Maximize2 className="size-4" aria-hidden /></span>
        </button>
        <ol className="space-y-2.5">
          {sample.notes.map((note, i) => (
            <li key={i} className="flex gap-2.5 text-sm">
              {sample.numbered
                ? <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-ink">{i + 1}</span>
                : <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-hidden />}
              <span>{tc(note)}</span>
            </li>
          ))}
        </ol>
      </div>
      <p className="mt-3 text-xs text-ink-soft">{t('sample.fictional')}</p>
      {zoom && (
        <div role="dialog" aria-modal="true" aria-label={sample.alt} className="fixed inset-0 z-[60] grid place-items-center bg-black/70 p-4" onClick={() => setZoom(false)}>
          <img src={sample.src} alt={sample.alt} className="max-h-[90dvh] max-w-full rounded-xl bg-white object-contain" />
          <button type="button" onClick={() => setZoom(false)} aria-label={t('askPanel.close')} className="absolute top-4 right-4 grid size-10 place-items-center rounded-full bg-surface text-ink cursor-pointer"><X className="size-5" aria-hidden /></button>
        </div>
      )}
    </section>
  );
}
