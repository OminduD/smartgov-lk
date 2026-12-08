import * as React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, Loader2, RefreshCw } from 'lucide-react';
import { findService } from '@/src/data/services/registry';
import { useI18n } from '@/src/lib/i18n';
import { serviceName } from '@/src/lib/services/display';
import { usePacks } from '@/src/features/packs/PacksContext';
import { itemStatus, splitRequirements } from '@/src/features/packs/status';
import { needsCheck, useCheck } from '@/src/features/packs/useCheck';
import { ProblemCard } from '@/src/features/problems/ProblemCard';
import { Button } from '@/src/components/ui/button';
import { ProgressRing } from '@/src/components/ui/progress-ring';
import { cn } from '@/src/lib/utils';

export default function CheckPage() {
  const { serviceId } = useParams();
  const { t, tf, language, tc } = useI18n();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const service = findService(serviceId)?.service;
  const { ready, packForService } = usePacks();
  const pack = service ? packForService(service.id) : undefined;
  const { phase, error, runCheck } = useCheck(service ?? findService('passport-new')!.service);
  const [okOpen, setOkOpen] = React.useState(false);
  const started = React.useRef(false);

  const shown = service && pack ? splitRequirements(service, pack.answers).shown : [];
  const canCheck = Boolean(pack?.documents.some((d) => d.versions.length > 0));

  React.useEffect(() => {
    if (!ready || !service || !pack || started.current || !canCheck) return;
    if (needsCheck(pack, service)) {
      started.current = true;
      void runCheck(pack.id);
    }
  }, [ready, service, pack, canCheck, runCheck]);

  if (!service) return null;
  const busy = phase === 'analyzing' || phase === 'assessing';
  const all = (pack?.problems ?? []).filter((p) => p.status !== 'fixed' && p.kind !== 'letter');
  const open = all.filter((p) => p.kind !== 'missing_document');
  const toAdd = all.filter((p) => p.kind === 'missing_document');
  const actionable = open.filter((p) => p.status === 'open');

  const okItems = shown.filter((r) => pack && itemStatus(pack, r.id).kind === 'ok');
  const allGood = Boolean(pack?.lastAssessedAt) && !busy && actionable.filter((p) => p.kind !== 'missing_document').length === 0 && toAdd.length === 0 && (pack?.lastScore ?? 0) >= 100;
  const basic = service.readinessAvailable === false;

  return (
    <div className="mx-auto max-w-3xl">
      <Link to={`/helper/${service.id}`} className="inline-flex items-center gap-1 text-sm font-medium text-ink-soft hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />{serviceName(service, language)}
      </Link>
      <header className="mt-2 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold sm:text-[32px]">{t('check.title')}</h1>
        <div className="flex items-center gap-3">
          <ProgressRing value={busy ? null : pack?.lastScore ?? null} size={60} label={t('helper.ready')} />
          {!busy && actionable.length > 0 && <span className="text-sm font-semibold text-ink-soft">→ {tf('check.fixCount', { count: actionable.length })}</span>}
        </div>
      </header>
      {basic && <p className="mt-2 text-sm text-ink-soft">{t('check.basicNote')}</p>}

      {!canCheck && ready && (
        <div className="mt-6 rounded-(--radius-card) bg-surface p-5 shadow-soft">
          <p>{t('check.notReady')}</p>
          <Link to={`/helper/${service.id}`} className="mt-3 inline-block font-semibold text-primary hover:underline">{t('check.backToHelper')}</Link>
        </div>
      )}

      {busy && (
        <div role="status" className="mt-6 rounded-(--radius-card) bg-surface p-5 shadow-soft">
          <p className="flex items-center gap-2 font-semibold"><Loader2 className="size-5 animate-spin text-primary" aria-hidden />{t('check.checking')}</p>
          <p className="mt-1 text-sm text-ink-soft">{phase === 'analyzing' ? t('check.analyzing') : t('check.assessing')}</p>
        </div>
      )}

      {phase === 'error' && (
        <div role="alert" className="mt-6 rounded-(--radius-card) bg-wrong-tint p-5 text-wrong">
          <p>{tf('check.failed', { error })}</p>
          <Button className="mt-3" variant="outline" onClick={() => pack && void runCheck(pack.id)}>{t('check.retry')}</Button>
        </div>
      )}

      {!busy && pack?.lastAssessedAt && canCheck && (
        <>
          {allGood ? (
            <motion.section
              initial={reduce ? false : { opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mt-6 flex flex-col items-center rounded-(--radius-card) bg-surface p-8 text-center shadow-soft"
            >
              <motion.span initial={reduce ? false : { scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}>
                <CheckCircle2 className="size-16 text-ok" aria-hidden />
              </motion.span>
              <h2 className="mt-3 text-2xl font-bold">{t('check.allGood')}</h2>
              <p className="mt-1 text-ink-soft">{t('check.allGoodBody')}</p>
              <Button size="lg" className="mt-5" onClick={() => navigate(`/helper/${service.id}/ready`)}>{t('check.goReady')}<ArrowRight className="size-4" aria-hidden /></Button>
            </motion.section>
          ) : (
            open.length > 0 && (
              <section className="mt-6" aria-labelledby="problems-heading">
                <h2 id="problems-heading" className="sr-only">{t('check.problemsHeading')}</h2>
                <ul className="overflow-hidden rounded-(--radius-card) bg-surface shadow-soft">
                  {open.map((problem, i) => (
                    <motion.li key={problem.id} className="border-b border-line last:border-b-0" initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : i * 0.05 }}>
                      <ProblemCard problem={problem} pack={pack} />
                    </motion.li>
                  ))}
                </ul>
              </section>
            )
          )}

          {toAdd.length > 0 && (
            <section className="mt-4 rounded-(--radius-card) bg-surface p-4 shadow-soft" aria-labelledby="to-add">
              <h2 id="to-add" className="text-sm font-semibold">{t('check.stillToAdd')}</h2>
              <ul className="mt-2 space-y-1">
                {toAdd.flatMap((p) => p.requirementIds).map((id) => (
                  <li key={id}>
                    <Link to={`/helper/${service.id}/doc/${id}`} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-surface-2">
                      <span>{service.requirements.find((r) => r.id === id)?.title ?? id}</span><ArrowRight className="size-4 text-ink-soft" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {okItems.length > 0 && (
            <section className="mt-4">
              <button type="button" onClick={() => setOkOpen((v) => !v)} aria-expanded={okOpen} className="flex items-center gap-2 text-sm font-semibold text-ok cursor-pointer">
                <CheckCircle2 className="size-4" aria-hidden />{okItems.length === 1 ? t('check.looksRightOne') : tf('check.looksRight', { count: okItems.length })}
                <ChevronDown className={cn('size-4 transition-transform', okOpen && 'rotate-180')} aria-hidden />
              </button>
              {okOpen && (
                <ul className="mt-2 space-y-1 text-sm">
                  {okItems.map((r) => <li key={r.id} className="rounded-lg bg-ok-tint px-3 py-2 text-ok">✓ {tc(r.title)}</li>)}
                </ul>
              )}
            </section>
          )}

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => pack && void runCheck(pack.id)}><RefreshCw className="size-4" aria-hidden />{t('check.checkAgain')}</Button>
            {!allGood && actionable.length > 0 && (
              <Button size="lg" onClick={() => navigate(`/helper/${service.id}/fix`)}>{t('check.letsCorrect')}<ArrowRight className="size-4" aria-hidden /></Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
