import * as React from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { CheckCircle2, ExternalLink, FolderOpen, Printer } from 'lucide-react';
import { findService } from '@/src/data/services/registry';
import { useI18n } from '@/src/lib/i18n';
import { serviceName } from '@/src/lib/services/display';
import { usePacks } from '@/src/features/packs/PacksContext';
import { itemStatus, splitRequirements } from '@/src/features/packs/status';
import { RequirementIcon } from '@/src/features/packs/requirementIcon';
import { isFormLike } from '@/src/lib/services/forms';
import { ProgressRing } from '@/src/components/ui/progress-ring';
import { Button } from '@/src/components/ui/button';
import { cn } from '@/src/lib/utils';

/** §4.6 "You're ready for the office": the bring list, the office steps with sources, fees and time, print. */
export default function ReadyPage() {
  const { serviceId } = useParams();
  const { t, tf, language, tc } = useI18n();
  const reduce = useReducedMotion();
  const { packForService } = usePacks();
  const definition = findService(serviceId);
  if (!definition) {
    return <p className="py-16 text-center font-semibold">{t('helper.notFound')}</p>;
  }
  const { service, steps } = definition;
  const pack = packForService(service.id);
  const { shown } = splitRequirements(service, pack?.answers ?? {});
  const notAdded = shown.filter((r) => r.mandatory && itemStatus(pack, r.id).kind === 'todo');
  const score = pack?.lastScore ?? null;

  return (
    <div className="mx-auto max-w-3xl print:max-w-none">
      <Link to={`/helper/${service.id}`} className="text-sm font-semibold text-ink-soft hover:text-ink no-print">← {serviceName(service, language)}</Link>

      <motion.header
        initial={reduce ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="mt-3 flex items-center gap-5 rounded-(--radius-card) bg-surface p-6 shadow-soft"
      >
        <ProgressRing value={score} size={84} label={t('helper.ready')} />
        <div className="min-w-0">
          <h1 className="text-2xl font-bold leading-tight sm:text-[30px]">{t('ready.title')}</h1>
          <p className="mt-1 text-ink-soft">{tf('ready.subtitle', { service: serviceName(service, language) })}</p>
        </div>
      </motion.header>

      {notAdded.length > 0 && (
        <p className="mt-4 rounded-xl bg-warn-tint px-4 py-3 text-sm text-warn">
          {tf('ready.stillMissing', { list: notAdded.map((r) => tc(r.title)).join(', ') })}
        </p>
      )}

      <section className="mt-6 rounded-(--radius-card) bg-surface p-5 shadow-soft" aria-labelledby="bring">
        <h2 id="bring" className="text-lg font-semibold">{t('ready.bring')}</h2>
        <ul className="mt-3 divide-y divide-line">
          {shown.map((r) => {
            const status = itemStatus(pack, r.id).kind;
            const form = isFormLike(r);
            return (
              <li key={r.id} className="flex items-start gap-3 py-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-tint text-primary"><RequirementIcon requirement={r} /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{tc(r.title)}{!r.mandatory && <span className="ml-2 text-xs font-normal text-ink-soft">{t('ready.ifApplies')}</span>}</p>
                  <p className="text-sm text-ink-soft">{form ? t('ready.bringForm') : t('ready.bringOriginal')}</p>
                </div>
                <span aria-hidden className={cn('mt-1 grid size-6 place-items-center rounded-md border-2', status === 'ok' || status === 'added' ? 'border-ok bg-ok text-white' : 'border-line')}>
                  {(status === 'ok' || status === 'added') && <CheckCircle2 className="size-4" />}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-6 rounded-(--radius-card) bg-surface p-5 shadow-soft" aria-labelledby="steps">
        <h2 id="steps" className="text-lg font-semibold">{t('ready.atOffice')}</h2>
        <ol className="mt-3 space-y-3">
          {steps.map((step, i) => (
            <li key={i} className="flex gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-ink">{i + 1}</span>
              <p className="text-sm">
                {tc(step.text)}{' '}
                <a href={step.source.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary hover:underline no-print">
                  {t('ready.source')}<ExternalLink className="size-3" aria-hidden />
                </a>
              </p>
            </li>
          ))}
        </ol>
        <dl className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-surface-2 p-3"><dt className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{t('ready.fees')}</dt><dd className="mt-1 text-sm">{tc(service.feesNote)}</dd></div>
          <div className="rounded-xl bg-surface-2 p-3"><dt className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{t('ready.time')}</dt><dd className="mt-1 text-sm">{tc(service.processingTimeNote)}</dd></div>
        </dl>
        <p className="mt-3 text-xs text-ink-soft">{t('ready.feesCaveat')}</p>
      </section>

      <div className="mt-6 flex flex-wrap gap-3 no-print">
        <Button size="lg" onClick={() => window.print()}><Printer className="size-5" aria-hidden />{t('ready.print')}</Button>
        <Link to={pack ? `/my/${pack.id}` : '/my'} className="inline-flex h-12 items-center gap-2 rounded-(--radius-control) bg-surface px-5 font-semibold shadow-soft hover:bg-surface-2">
          <FolderOpen className="size-5" aria-hidden />{t('ready.saved')}
        </Link>
      </div>
    </div>
  );
}
