import * as React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, ListChecks, RotateCcw, SkipForward, Upload } from 'lucide-react';
import { findService } from '@/src/data/services/registry';
import { getFormMap } from '@/src/data/forms';
import type { FormField, FormMap } from '@/src/data/forms/schema';
import { useI18n } from '@/src/lib/i18n';
import { usePdfPageImages } from '@/src/lib/media/pdf';
import { requirementTitle } from '@/src/lib/problems/text';
import { serviceName } from '@/src/lib/services/display';
import { usePacks } from '@/src/features/packs/PacksContext';
import { itemStatus, splitRequirements } from '@/src/features/packs/status';
import { FieldCard } from '@/src/features/forms/FieldCard';
import { ProblemCrop } from '@/src/features/problems/ProblemCrop';
import { ChecksList } from '@/src/features/problems/ChecksList';
import { Button } from '@/src/components/ui/button';
import { cn } from '@/src/lib/utils';
import type { Problem } from '@/src/types';

/** The form box a problem is about: its own form field, or the box that must match the mismatched value. */
function fieldFor(problem: Problem, map: FormMap | undefined): FormField | undefined {
  if (!map) return undefined;
  if (problem.formFieldId) return map.fields.find((f) => f.id === problem.formFieldId);
  if (problem.fieldKey) return map.fields.find((f) => f.mustMatch?.some((m) => m.fieldKey === problem.fieldKey));
  return undefined;
}

/**
 * The fix guide: one problem at a time, quiz-style. A crop of the user's own document shows the spot, the
 * guide's example shows how it should look, and the person marks it fixed or skips it. Skipping is always allowed.
 */
export default function FixPage() {
  const { serviceId, requirementId } = useParams();
  const { t, tf, language } = useI18n();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const service = findService(serviceId)?.service;
  const { packForService, updatePack } = usePacks();
  const pack = service ? packForService(service.id) : undefined;
  const requirement = service?.requirements.find((r) => r.id === requirementId);
  const formId = requirement?.formId ?? service?.requirements.find((r) => r.formId)?.formId;
  const [map, setMap] = React.useState<FormMap>();
  const { images } = usePdfPageImages(map?.file, map?.pages.length ?? 0, 1400);

  // The problems this guide walks through are fixed when the page opens, so marking one doesn't reshuffle the list.
  const [queue, setQueue] = React.useState<string[] | null>(null);
  const [index, setIndex] = React.useState(0);
  const [outcome, setOutcome] = React.useState<Record<string, 'fixed' | 'skipped'>>({});

  React.useEffect(() => {
    let live = true;
    getFormMap(formId).then((m) => live && setMap(m));
    return () => { live = false; };
  }, [formId]);

  React.useEffect(() => {
    if (!pack || queue) return;
    const relevant = pack.problems.filter((p) => p.status === 'open' && p.kind !== 'letter'
      && (requirementId ? p.requirementIds.includes(requirementId) : p.kind !== 'missing_document'));
    setQueue(relevant.map((p) => p.id));
  }, [pack, queue, requirementId]);

  if (!service) return null;
  const problems = (queue ?? []).map((id) => pack?.problems.find((p) => p.id === id)).filter((p): p is Problem => Boolean(p));
  const done = queue !== null && index >= problems.length;
  const current = problems[index];
  const back = requirement ? `/helper/${service.id}/doc/${requirement.id}?tab=add` : `/helper/${service.id}/check`;

  const mark = async (problem: Problem, result: 'fixed' | 'skipped') => {
    setOutcome((o) => ({ ...o, [problem.id]: result }));
    if (pack) {
      await updatePack(pack.id, (p) => ({
        ...p,
        problems: p.problems.map((x) => (x.id !== problem.id ? x : { ...x, status: result === 'fixed' ? 'fixed' : x.severity === 'warn' ? 'acknowledged' : 'open' })),
      }));
    }
    setIndex((i) => i + 1);
  };

  // The next thing to do on the list: an item not yet added, or one that still has open problems.
  const shown = pack ? splitRequirements(service, pack.answers).shown : [];
  const next = shown.find((r) => r.id !== requirementId && ['todo', 'wrong', 'warn'].includes(itemStatus(pack, r.id).kind));
  const fixedCount = Object.values(outcome).filter((v) => v === 'fixed').length;
  const skippedCount = Object.values(outcome).filter((v) => v === 'skipped').length;

  return (
    <div className="mx-auto max-w-3xl">
      <Link to={requirement ? `/helper/${service.id}/doc/${requirement.id}` : `/helper/${service.id}`} className="inline-flex items-center gap-1 text-sm font-medium text-ink-soft hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />{requirement ? requirementTitle(requirement.id, language) : serviceName(service, language)}
      </Link>
      <h1 className="mt-2 text-2xl font-bold sm:text-[32px]">{requirement ? tf('fix.titleFor', { document: requirementTitle(requirement.id, language) }) : t('fix.title')}</h1>

      {problems.length > 0 && !done && (
        <div className="mt-4" aria-hidden>
          <div className="flex justify-between text-xs font-semibold text-ink-soft">
            <span>{tf('fix.progress', { current: index + 1, total: problems.length })}</span>
            <span>{tf('fix.fixedSoFar', { count: fixedCount })}</span>
          </div>
          <div className="mt-1.5 flex gap-1">
            {problems.map((p, i) => (
              <span key={p.id} className={cn('h-1.5 flex-1 rounded-full transition-colors',
                outcome[p.id] === 'fixed' ? 'bg-ok' : outcome[p.id] === 'skipped' ? 'bg-ink-soft/40' : i === index ? 'bg-primary' : 'bg-surface-2')} />
            ))}
          </div>
        </div>
      )}

      <AnimatePresence mode="wait">
        {current && !done && (
          <motion.section
            key={current.id}
            initial={reduce ? false : { opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? undefined : { opacity: 0, x: -24 }}
            transition={{ duration: 0.2 }}
            className="mt-5 overflow-hidden rounded-(--radius-card) bg-surface shadow-soft"
            aria-labelledby="fix-title"
          >
            <div className={cn('px-5 py-3 text-sm font-semibold', current.severity === 'wrong' ? 'bg-wrong-tint text-wrong' : 'bg-warn-tint text-warn')}>
              {current.severity === 'wrong' ? t('fix.mustFix') : t('fix.shouldCheck')}
            </div>
            <div className="space-y-5 p-5">
              <div>
                <h2 id="fix-title" className="text-xl font-bold leading-snug">{current.title}</h2>
                <p className="mt-1 text-ink-soft">{current.explanation}</p>
              </div>

              <ProblemCrops problem={current} pack={pack} />

              {current.fixSteps.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{t('fix.howTo')}</h3>
                  <ol className="mt-2 space-y-2">
                    {current.fixSteps.map((step, i) => (
                      <li key={i} className="flex gap-3">
                        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary-tint text-xs font-bold text-primary">{i + 1}</span>
                        <span className="pt-0.5">{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {map && fieldFor(current, map) && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{t('fix.shouldLook')}</h3>
                  <div className="mt-2">
                    <FieldCard
                      field={fieldFor(current, map)!}
                      map={map}
                      images={images}
                      serviceId={service.id}
                      formAnswers={pack?.formAnswers}
                      compact
                    />
                  </div>
                </div>
              )}
            </div>
            <div className="flex flex-col-reverse gap-2 border-t border-line p-4 sm:flex-row sm:items-center sm:justify-between">
              <Button variant="ghost" disabled={index === 0} onClick={() => setIndex((i) => Math.max(0, i - 1))}><ArrowLeft className="size-4" aria-hidden />{t('fix.previous')}</Button>
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button variant="outline" onClick={() => void mark(current, 'skipped')}><SkipForward className="size-4" aria-hidden />{current.severity === 'warn' ? t('fix.skipRight') : t('fix.skip')}</Button>
                <Button size="lg" onClick={() => void mark(current, 'fixed')}><Check className="size-4" aria-hidden />{t('fix.fixedIt')}</Button>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {done && (
        <motion.section
          initial={reduce ? false : { opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mt-6 flex flex-col items-center rounded-(--radius-card) bg-surface p-8 text-center shadow-soft"
        >
          <CheckCircle2 className="size-16 text-ok" aria-hidden />
          {problems.length === 0 ? (
            <>
              <h2 className="mt-3 text-2xl font-bold">{t('fix.nothingTitle')}</h2>
              <p className="mt-1 text-ink-soft">{t('fix.nothingBody')}</p>
            </>
          ) : (
            <>
              <h2 className="mt-3 text-2xl font-bold">{t('fix.doneTitle')}</h2>
              <p className="mt-1 text-ink-soft">{tf('fix.doneBody', { fixed: fixedCount, skipped: skippedCount })}</p>
              {fixedCount > 0 && (
                <p className="mt-4 max-w-md rounded-xl bg-primary-tint px-4 py-3 text-sm text-primary">{t('fix.recheckHint')}</p>
              )}
            </>
          )}
          <div className="mt-6 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            {fixedCount > 0 && (
              <Button variant="outline" onClick={() => navigate(back)}><Upload className="size-4" aria-hidden />{t('fix.addCorrected')}</Button>
            )}
            {problems.length > 0 && (
              <Button variant="ghost" onClick={() => { setIndex(0); setOutcome({}); }}><RotateCcw className="size-4" aria-hidden />{t('fix.again')}</Button>
            )}
            {next ? (
              <Button size="lg" onClick={() => navigate(`/helper/${service.id}/doc/${next.id}`)}>{tf('fix.next', { document: next.title })}<ArrowRight className="size-4" aria-hidden /></Button>
            ) : (
              <Button size="lg" onClick={() => navigate(`/helper/${service.id}/check`)}><ListChecks className="size-4" aria-hidden />{t('fix.checkAll')}</Button>
            )}
          </div>
          <Link to={`/helper/${service.id}`} className="mt-4 text-sm font-semibold text-ink-soft hover:text-ink">{t('check.backToHelper')}</Link>
        </motion.section>
      )}

      {(done || problems.length > 0) && pack?.checks && (
        <ChecksList className="mt-5" checks={pack.checks.filter((c) => !requirementId || c.requirementId === requirementId)} />
      )}
    </div>
  );
}

/** The spot on the user's own document(s): side by side for a mismatch, one big crop otherwise. */
function ProblemCrops({ problem, pack }: { problem: Problem; pack: Parameters<typeof ProblemCrop>[0]['pack'] }) {
  const crops = problem.boxes.length
    ? problem.boxes.map((b) => ({ requirementId: b.documentId, box: b.box }))
    : problem.kind === 'missing_document' ? [] : problem.requirementIds.map((id) => ({ requirementId: id, box: undefined }));
  const { language } = useI18n();
  if (!crops.length) return null;
  return (
    <div className={cn('grid items-start gap-3', crops.length > 1 ? 'grid-cols-2' : 'grid-cols-1')}>
      {crops.map((c, i) => (
        <ProblemCrop key={`${c.requirementId}-${i}`} pack={pack} requirementId={c.requirementId} box={c.box} label={requirementTitle(c.requirementId, language)} />
      ))}
    </div>
  );
}
