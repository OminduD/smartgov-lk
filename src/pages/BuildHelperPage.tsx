import * as React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { CheckCircle2, Globe, Loader2, RotateCcw, Sparkles } from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { civicApi } from '@/src/lib/api/civicApi';
import { useI18n } from '@/src/lib/i18n';
import { assistantUrl } from '@/src/lib/assistant';
import { rememberDiscoveredService } from '@/src/lib/services/discovered';
import { cn } from '@/src/lib/utils';

const stages = ['build.stageSearch', 'build.stageRead', 'build.stageVerify', 'build.stageAssemble'] as const;

/**
 * "/helper/new?q=…": Civic AI searches official Sri Lankan websites, code checks every citation,
 * and the result opens as a normal step-by-step helper.
 */
export default function BuildHelperPage() {
  const { t, language } = useI18n();
  const reduce = useReducedMotion();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const question = (params.get('q') ?? '').trim();
  const [stage, setStage] = React.useState(0);
  const [error, setError] = React.useState('');
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    if (question.length < 3) return;
    let live = true;
    setError('');
    setStage(0);
    // The request is one call; the stages pace what the person sees while it runs.
    const timers = [6000, 16000, 30000].map((ms, i) => window.setTimeout(() => live && setStage(i + 1), ms));
    civicApi.discoverService(question, language)
      .then((r) => {
        if (!live) return;
        if (r.definition) rememberDiscoveredService(r.definition);
        navigate(`/helper/${r.serviceId}`, { replace: true });
      })
      .catch((e: unknown) => { if (live) setError(e instanceof Error ? e.message : String(e)); });
    return () => { live = false; timers.forEach((id) => window.clearTimeout(id)); };
  }, [question, language, navigate, attempt]);

  if (question.length < 3) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <p className="font-semibold">{t('build.noQuestion')}</p>
        <Link to="/services" className="mt-4 inline-block font-semibold text-primary hover:underline">{t('shell.services')}</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl py-10">
      <div className="rounded-(--radius-card) bg-surface p-6 shadow-soft sm:p-8">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary-tint text-primary">
          {error ? <Globe className="size-7" aria-hidden /> : <Sparkles className={cn('size-7', !reduce && 'animate-pulse')} aria-hidden />}
        </div>
        <h1 className="mt-4 text-center font-display text-xl font-semibold">{t('build.title')}</h1>
        <p className="mt-1 text-center text-sm text-ink-soft">“{question}”</p>

        {!error ? (
          <ol className="mt-6 space-y-2" aria-live="polite">
            {stages.map((key, i) => (
              <motion.li
                key={key}
                initial={reduce ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: i <= stage ? 1 : 0.45, y: 0 }}
                className={cn('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm', i === stage ? 'bg-primary-tint text-ink' : 'text-ink-soft')}
              >
                {i < stage ? <CheckCircle2 className="size-4 text-ok" aria-hidden />
                  : i === stage ? <Loader2 className="size-4 animate-spin text-primary" aria-hidden />
                  : <span className="size-4 rounded-full border border-line" aria-hidden />}
                {t(key)}
              </motion.li>
            ))}
          </ol>
        ) : (
          <div className="mt-6 space-y-4 text-center">
            <p role="alert" className="rounded-xl bg-wrong-tint px-3 py-2 text-sm text-wrong">{error}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => setAttempt((n) => n + 1)}><RotateCcw className="size-4" aria-hidden />{t('build.retry')}</Button>
              <Button variant="outline" onClick={() => navigate(assistantUrl({ question }))}>{t('home.askAi')}</Button>
            </div>
          </div>
        )}
        <p className="mt-6 text-center text-xs text-ink-soft">{t('build.note')}</p>
      </div>
    </div>
  );
}
