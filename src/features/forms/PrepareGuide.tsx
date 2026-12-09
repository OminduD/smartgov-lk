import * as React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, CheckCircle2, ExternalLink, ListChecks, Loader2, RotateCcw } from 'lucide-react';
import { GlassLogoMark } from '@/src/components/ui/glass-logo-button';
import { Button } from '@/src/components/ui/button';
import { civicApi, type PrepareGuide as Guide } from '@/src/lib/api/civicApi';
import { useI18n } from '@/src/lib/i18n';
import type { GovernmentService, ServiceRequirement } from '@/src/types';
import { sampleFor } from '@/src/data/samples';
import { SampleCard } from './SampleCard';

const cacheKey = (s: string, r: string, l: string) => `civicready.prepare.v1:${s}:${r}:${l}`;

/** "How to prepare" for items that aren't forms: steps, what it should look like, mistakes to avoid. */
export function PrepareGuide({ service, requirement, onReady }: { service: GovernmentService; requirement: ServiceRequirement; onReady: () => void }) {
  const { t, language, tc } = useI18n();
  const reduce = useReducedMotion();
  const key = cacheKey(service.id, requirement.id, language);
  const [guide, setGuide] = React.useState<Guide | null>(() => {
    try { return JSON.parse(sessionStorage.getItem(key) ?? 'null') as Guide | null; } catch { return null; }
  });
  const [error, setError] = React.useState('');
  const [attempt, setAttempt] = React.useState(0);
  const [ticked, setTicked] = React.useState<Set<number>>(new Set());

  React.useEffect(() => {
    if (guide) return;
    let live = true;
    setError('');
    civicApi.prepareGuide(service.id, requirement.id, language)
      .then((g) => { if (!live) return; setGuide(g); try { sessionStorage.setItem(key, JSON.stringify(g)); } catch { /* full */ } })
      .catch((e: unknown) => { if (live) setError(e instanceof Error ? e.message : String(e)); });
    return () => { live = false; };
  }, [guide, key, service.id, requirement.id, language, attempt]);

  const sample = sampleFor(requirement);
  // Shown at once, before (and even without) the AI guide.
  const instant = (
    <>
      <section className="rounded-(--radius-card) bg-surface p-5 shadow-soft">
        <h2 className="font-semibold">{t('prepare.where')}</h2>
        <p className="mt-1 text-sm">{tc(requirement.howToGet ?? requirement.description)}</p>
        {requirement.howToGet && requirement.description !== requirement.howToGet && <p className="mt-1 text-sm text-ink-soft">{tc(requirement.description)}</p>}
      </section>
      {sample && <SampleCard sample={sample} />}
    </>
  );
  if (error || !guide) {
    return (
      <div className="space-y-4">
        {instant}
        {error ? (
          <div className="rounded-(--radius-card) bg-surface p-5 shadow-soft">
            <p role="alert" className="text-sm text-wrong">{error}</p>
            <Button className="mt-3" variant="outline" onClick={() => setAttempt((n) => n + 1)}><RotateCcw className="size-4" aria-hidden />{t('build.retry')}</Button>
          </div>
        ) : (
          <div role="status" className="space-y-2 rounded-(--radius-card) bg-surface p-5 shadow-soft">
            <p className="flex items-center gap-2 text-sm text-ink-soft"><Loader2 className="size-4 animate-spin" aria-hidden />{t('prepare.loading')}</p>
            {[0, 1, 2].map((i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-surface-2" />)}
          </div>
        )}
        <Button size="lg" variant="outline" className="w-full sm:w-auto" onClick={onReady}>{t('prepare.ready')}</Button>
      </div>
    );
  }
  const allTicked = guide.looksRight.length > 0 && ticked.size === guide.looksRight.length;
  return (
    <div className="space-y-4">
      {sample && <SampleCard sample={sample} />}
      <p className="flex items-start gap-2 rounded-xl bg-primary-tint px-3 py-2.5 text-sm text-ink">
        <GlassLogoMark className="mt-0.5 size-4 shrink-0" aria-hidden />{guide.summary}
      </p>

      <section className="rounded-(--radius-card) bg-surface p-5 shadow-soft">
        <h2 className="font-semibold">{t('prepare.steps')}</h2>
        <ol className="mt-3 space-y-3">
          {guide.steps.map((step, i) => (
            <motion.li key={i} initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : i * 0.06 }} className="flex gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-ink">{i + 1}</span>
              <div><p className="font-semibold">{step.title}</p><p className="text-sm text-ink-soft">{step.detail}</p></div>
            </motion.li>
          ))}
        </ol>
      </section>

      <section className="rounded-(--radius-card) bg-surface p-5 shadow-soft">
        <h2 className="flex items-center gap-2 font-semibold"><ListChecks className="size-5 text-primary" aria-hidden />{t('prepare.looksRight')}</h2>
        <ul className="mt-3 space-y-1.5">
          {guide.looksRight.map((item, i) => {
            const on = ticked.has(i);
            return (
              <li key={i}>
                <label className={`flex cursor-pointer items-start gap-2.5 rounded-lg px-3 py-2 text-sm ${on ? 'bg-ok-tint/60' : 'bg-surface-2'}`}>
                  <input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-ok)]" checked={on}
                    onChange={() => setTicked((prev) => { const next = new Set(prev); if (next.has(i)) next.delete(i); else next.add(i); return next; })} />
                  {item}
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      {guide.mistakes.length > 0 && (
        <section className="rounded-(--radius-card) bg-warn-tint p-5">
          <h2 className="flex items-center gap-2 font-semibold text-warn"><AlertTriangle className="size-5" aria-hidden />{t('prepare.mistakes')}</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{guide.mistakes.map((m, i) => <li key={i}>{m}</li>)}</ul>
        </section>
      )}

      {guide.sources.length > 0 && (
        <p className="text-xs text-ink-soft">
          {t('prepare.from')}{' '}
          {guide.sources.map((s, i) => (
            <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
              {i > 0 && ', '}{s.title}<ExternalLink className="size-3" aria-hidden />
            </a>
          ))}
        </p>
      )}

      <Button size="lg" className="w-full sm:w-auto" onClick={onReady}>
        {allTicked ? <CheckCircle2 className="size-5" aria-hidden /> : null}{t('prepare.ready')}
      </Button>
    </div>
  );
}
