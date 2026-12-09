import * as React from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ChevronDown, ChevronRight, ExternalLink, FlaskConical, Globe, Loader2 } from 'lucide-react';
import { GlassLogoMark } from '@/src/components/ui/glass-logo-button';
import { onlineGuideFor } from '@/src/data/online';
import { findService, serviceRegistry } from '@/src/data/services/registry';
import { useI18n } from '@/src/lib/i18n';
import { serviceName } from '@/src/lib/services/display';
import { usePacks } from '@/src/features/packs/PacksContext';
import { itemStatus, listChangingQuestions, pillFor, splitRequirements } from '@/src/features/packs/status';
import { RequirementIcon } from '@/src/features/packs/requirementIcon';
import { demoEnabled, demoSets, loadDemoFile } from '@/src/features/packs/demo';
import { Button } from '@/src/components/ui/button';
import { ProgressRing } from '@/src/components/ui/progress-ring';
import { StatusPill } from '@/src/components/ui/status-pill';
import { cn } from '@/src/lib/utils';
import type { EligibilityQuestion, GovernmentService, SupportedLanguage } from '@/src/types';

function questionText(q: EligibilityQuestion, language: SupportedLanguage) {
  return (language === 'si' ? q.promptSi : language === 'ta' ? q.promptTa : undefined) ?? q.prompt;
}
function optionText(o: EligibilityQuestion['options'][number], language: SupportedLanguage) {
  return (language === 'si' ? o.labelSi : language === 'ta' ? o.labelTa : undefined) ?? o.label;
}

/** Services the user may have meant instead: same category, plus `supersedes` relations either way. */
function relatedHelpers(service: GovernmentService): GovernmentService[] {
  const self = serviceRegistry.find((d) => d.service.id === service.id);
  return serviceRegistry
    .filter((d) => d.service.id !== service.id && (d.supersedes === service.id || self?.supersedes === d.service.id || d.service.category === service.category))
    .sort((a, b) => Number(b.supersedes === service.id) - Number(a.supersedes === service.id))
    .map((d) => d.service)
    .slice(0, 4);
}


export default function HelperPage() {
  const { serviceId } = useParams();
  const { t, tf, language, tc } = useI18n();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const { ready, packForService, ensurePack, updatePack, addVersion } = usePacks();
  const location = useLocation();
  const [demoBusy, setDemoBusy] = React.useState(false);
  const definition = findService(serviceId);
  const service = definition?.service;
  const [showHidden, setShowHidden] = React.useState(false);
  const [stepsOpen, setStepsOpen] = React.useState(false);

  // Create the pack on the first visit.
  React.useEffect(() => {
    if (ready && service && !packForService(service.id)) void ensurePack(service.id);
  }, [ready, service, packForService, ensurePack]);

  if (!service || !definition) {
    return (
      <div className="py-16 text-center">
        <p className="text-lg font-semibold">{t('helper.notFound')}</p>
        <Link to="/" className="mt-4 inline-block font-semibold text-primary hover:underline">{t('helper.backHome')}</Link>
      </div>
    );
  }

  const pack = packForService(service.id);
  const answers = pack?.answers ?? {};
  const questions = listChangingQuestions(service);
  const { shown, hidden } = splitRequirements(service, answers);
  const canCheck = Boolean(pack?.documents.some((d) => d.versions.length > 0));
  const related = relatedHelpers(service);
  const online = onlineGuideFor(service.id);
  const basic = service.readinessAvailable === false;

  const demoSet = demoEnabled(location.search) ? demoSets[service.id] : undefined;
  const loadDemo = async () => {
    if (!demoSet) return;
    setDemoBusy(true);
    try {
      const target = await ensurePack(service.id);
      // The sample person is unmarried and has no profession proof: keep those rows hidden.
      await updatePack(target.id, (p) => ({ ...p, answers: {}, problems: [], lastScore: undefined, lastAssessedAt: undefined }));
      for (const [requirementId, url] of Object.entries(demoSet)) {
        const n = await loadDemoFile(url);
        await addVersion(target.id, requirementId, n.blob, { mime: 'image/jpeg', pageCount: n.pageCount, width: n.width, height: n.height });
      }
      navigate(`/helper/${service.id}/check`);
    } finally {
      setDemoBusy(false);
    }
  };

  const answer = (questionId: string, value: string) => {
    if (!pack) return;
    void updatePack(pack.id, (p) => ({ ...p, answers: { ...p.answers, [questionId]: value } }));
  };

  const hiddenReason = (requirementId: string) => {
    const req = service.requirements.find((r) => r.id === requirementId);
    const [key, expected] = Object.entries(req?.appliesWhen ?? {})[0] ?? [];
    const q = service.eligibilityQuestions.find((x) => x.id === key);
    if (!q) return '';
    const option = q.options.find((o) => o.value === expected);
    return tf('helper.hiddenBecause', { answer: option ? optionText(option, language) : String(expected), question: questionText(q, language) });
  };

  return (
    <div className="w-full">
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold uppercase tracking-wide text-primary">{t('helper.kicker')}</p>
          <h1 className="mt-1 text-2xl font-bold leading-tight sm:text-[32px]">{serviceName(service, language)}</h1>
          <p className="mt-2 text-ink-soft">{tc(service.shortDescription)}</p>
          {service.id.startsWith('ai-') && (
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-warn-tint px-3 py-2 text-sm text-warn">
              <GlassLogoMark className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{tf('build.banner', { date: service.lastReviewed })}</span>
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-center gap-1">
          <ProgressRing value={pack?.lastScore ?? null} size={64} label={t('helper.ready')} />
          <span className="text-xs text-ink-soft">{t('helper.ready')}</span>
        </div>
      </header>

      {related.length > 0 && (
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span className="text-ink-soft">{t('helper.notYou')}</span>
          {related.map((r, i) => (
            <React.Fragment key={r.id}>
              {i > 0 && <span aria-hidden className="text-ink-soft">·</span>}
              <Link to={`/helper/${r.id}`} className="font-medium text-primary underline-offset-2 hover:underline">{serviceName(r, language)}</Link>
            </React.Fragment>
          ))}
        </p>
      )}

      {online && (
        <Link to={`/helper/${service.id}/online`} className="mt-5 flex items-center gap-4 rounded-(--radius-card) bg-primary p-4 text-primary-ink shadow-soft hover:brightness-110">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-ink/15"><Globe className="size-6" aria-hidden /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{t('online.helperCardTitle')}</span>
            <span className="block text-sm opacity-90">{tf('online.helperCardBody', { portal: new URL(online.portal.url).host })}</span>
          </span>
          <ChevronRight className="size-5 shrink-0" aria-hidden />
        </Link>
      )}

      {questions.map((q) => (
        <fieldset key={q.id} className="mt-6 rounded-(--radius-card) bg-surface p-4 shadow-soft sm:p-5">
          <legend className="sr-only">{questionText(q, language)}</legend>
          <p aria-hidden className="font-semibold">{questionText(q, language)}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {q.options.map((o) => {
              const selected = (answers[q.id] ?? (q.options.some((x) => x.value === 'no') ? 'no' : undefined)) === o.value;
              return (
                <label
                  key={o.value}
                  className={cn(
                    'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-(--radius-control) px-4 text-sm font-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-primary',
                    selected ? 'bg-primary-tint text-primary ring-2 ring-primary' : 'bg-surface-2 text-ink hover:bg-line'
                  )}
                >
                  <input type="radio" className="sr-only" name={q.id} value={o.value} checked={selected} onChange={() => answer(q.id, o.value)} />
                  <span aria-hidden className={cn('grid size-4 place-items-center rounded-full border-2', selected ? 'border-primary' : 'border-ink-soft')}>
                    {selected && <span className="size-2 rounded-full bg-primary" />}
                  </span>
                  {optionText(o, language)}
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}

      <section className="mt-8" aria-labelledby="need-heading">
        <div className="flex items-center justify-between gap-2">
          <h2 id="need-heading" className="text-lg font-semibold">{t('helper.whatYouNeed')}</h2>
          <span className="text-xs font-semibold text-ink-soft" title={basic ? t('helper.basicCheckHint') : undefined}>
            {basic ? t('helper.basicCheck') : t('helper.fullCheck')}
          </span>
        </div>
        <ul className="mt-3 overflow-hidden rounded-(--radius-card) bg-surface shadow-soft">
          {shown.map((req, i) => {
            const status = itemStatus(pack, req.id);
            const label = status.kind === 'wrong' || status.kind === 'warn' ? tf(`helper.status.${status.kind}`, { count: status.count }) : t(`helper.status.${status.kind}`);
            return (
              <motion.li
                key={req.id}
                initial={reduce ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: reduce ? 0 : i * 0.03 }}
                className="border-b border-line last:border-b-0"
              >
                <Link
                  to={`/helper/${service.id}/doc/${req.id}`}
                  className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:px-5"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-tint text-primary">
                    <RequirementIcon requirement={req} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium leading-snug">{tc(req.title)}</span>
                    <span className="mt-0.5 block text-xs text-ink-soft line-clamp-1">
                      {req.formId ? `${t('helper.form')} · ${t('helper.howToFill')}` : !req.mandatory ? t('helper.optional') : req.description}
                    </span>
                  </span>
                  <StatusPill status={pillFor(status)}>{label}</StatusPill>
                  <ChevronRight className="size-4 shrink-0 text-ink-soft" aria-hidden />
                </Link>
              </motion.li>
            );
          })}
        </ul>

        {hidden.length > 0 && (
          <div className="mt-2">
            <button type="button" onClick={() => setShowHidden((v) => !v)} aria-expanded={showHidden} className="text-sm font-medium text-ink-soft underline-offset-2 hover:text-ink hover:underline cursor-pointer">
              {showHidden ? t('helper.hideWhyNotShown') : t('helper.whyNotShown')}
            </button>
            {showHidden && (
              <ul className="mt-2 space-y-1.5">
                {hidden.map((req) => (
                  <li key={req.id} className="flex items-start gap-2 rounded-xl bg-surface-2 px-3 py-2 text-sm">
                    <RequirementIcon requirement={req} className="mt-0.5 size-4 shrink-0 text-ink-soft" />
                    <span><span className="font-medium">{tc(req.title)}</span> — <span className="text-ink-soft">{hiddenReason(req.id)}</span></span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="mt-6 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
          <Button size="lg" disabled={!canCheck} onClick={() => navigate(`/helper/${service.id}/check`)}>
            {t('helper.checkEverything')}
          </Button>
          {!canCheck && <p className="text-sm text-ink-soft">{t('helper.checkHint')}</p>}
          {demoSet && (
            <Button variant="soft" disabled={demoBusy} onClick={() => void loadDemo()} className="sm:ml-auto">
              {demoBusy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <FlaskConical className="size-4" aria-hidden />}
              {t('helper.tryDemo')}
            </Button>
          )}
        </div>
      </section>

      <section className="mt-8">
        <button
          type="button"
          onClick={() => setStepsOpen((v) => !v)}
          aria-expanded={stepsOpen}
          className="flex w-full items-center justify-between rounded-(--radius-card) bg-surface px-4 py-3.5 text-left font-semibold shadow-soft focus-visible:outline-2 focus-visible:outline-primary sm:px-5 cursor-pointer"
        >
          {t('helper.stepsAtOffice')}
          <ChevronDown className={cn('size-5 transition-transform', stepsOpen && 'rotate-180')} aria-hidden />
        </button>
        {stepsOpen && (
          <ol className="mt-2 space-y-2">
            {definition.steps.map((step, i) => (
              <li key={i} className="flex gap-3 rounded-xl bg-surface px-4 py-3 text-sm shadow-soft">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-bold">{i + 1}</span>
                <span className="min-w-0">
                  {tc(step.text)}{' '}
                  <a href={step.source.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-medium text-primary hover:underline">
                    {t('helper.source')}<ExternalLink className="size-3" aria-hidden />
                  </a>
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

    </div>
  );
}
