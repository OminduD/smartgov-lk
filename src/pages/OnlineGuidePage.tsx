import * as React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useReducedMotion } from 'motion/react';
import { AlertTriangle, ArrowLeft, ExternalLink, Globe, Loader2, Lock, Puzzle, Sparkles } from 'lucide-react';
import { findService } from '@/src/data/services/registry';
import { onlineGuideFor } from '@/src/data/online';
import { useI18n } from '@/src/lib/i18n';
import { serviceName } from '@/src/lib/services/display';
import { cn } from '@/src/lib/utils';
import { useLiveGuide, useLivePortal, type LiveField, type LiveGuideField, type LivePage } from '@/src/features/online/useLivePortal';

/**
 * Live help for an online application. Nothing about the portal's screens is written here: the CivicReady
 * extension reads the screen the person has open on the official site (labels only, never what they type),
 * and Civic AI explains each box on it in the person's language. The page follows them screen by screen.
 */
export default function OnlineGuidePage() {
  const { serviceId } = useParams();
  const { t, tf, tc, language } = useI18n();
  const service = findService(serviceId)?.service;
  const guide = onlineGuideFor(serviceId);
  const { extension, pages, enable } = useLivePortal();
  const [picked, setPicked] = React.useState<number | null>(null);

  if (!service || !guide) return <p className="py-16 text-center font-semibold">{t('helper.notFound')}</p>;

  const portalHost = new URL(guide.portal.url).hostname;
  const onPortal = (page: LivePage) => page.scan.page.host === portalHost || page.scan.page.host.endsWith(`.${portalHost}`);
  const current = pages.find((p) => p.tabId === picked) ?? pages.find(onPortal);
  const others = pages.filter((p) => p !== current);

  return (
    <div className="w-full">
      <Link to={`/helper/${service.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />{serviceName(service, language)}
      </Link>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold uppercase tracking-wide text-primary">{t('online.live.kicker')}</p>
          <h1 className="mt-1 text-2xl font-bold leading-tight sm:text-[30px]">{tc(guide.title)}</h1>
          <p className="mt-1 text-sm text-ink-soft">{guide.portal.name} · {portalHost}</p>
        </div>
        <a
          href={guide.portal.url}
          target="_blank"
          rel="noreferrer"
          onClick={() => enable(portalHost)}
          className="inline-flex h-11 shrink-0 items-center gap-2 rounded-(--radius-control) bg-primary px-4 font-semibold text-primary-ink shadow-soft hover:brightness-110"
        >
          <Globe className="size-4" aria-hidden />{t('online.openPortal')}<ExternalLink className="size-3.5" aria-hidden />
        </a>
      </div>

      <div className="mt-6">
        {extension === 'checking' && (
          <p role="status" className="flex items-center gap-2 rounded-(--radius-card) bg-surface p-5 text-ink-soft shadow-soft">
            <Loader2 className="size-4 animate-spin" aria-hidden />{t('online.live.checking')}
          </p>
        )}

        {extension === 'missing' && (
          <section className="rounded-(--radius-card) bg-primary-tint p-5">
            <h2 className="flex items-center gap-2 font-semibold text-primary"><Puzzle className="size-5" aria-hidden />{t('online.live.missingTitle')}</h2>
            <p className="mt-1 text-sm">{t('online.live.missingBody')}</p>
            <Link to="/extension" className="mt-3 inline-flex h-10 items-center rounded-(--radius-control) bg-primary px-4 text-sm font-semibold text-primary-ink">{t('online.extGet')}</Link>
          </section>
        )}

        {extension === 'present' && !current && (
          <section className="rounded-(--radius-card) bg-surface p-5 shadow-soft">
            <h2 className="font-semibold">{t('online.live.waitTitle')}</h2>
            <ol className="mt-3 space-y-2 text-sm">
              {(['wait1', 'wait2', 'wait3'] as const).map((key, i) => (
                <li key={key} className="flex gap-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary-tint text-xs font-bold text-primary">{i + 1}</span>
                  <span className="pt-0.5">{t(`online.live.${key}`)}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 flex items-center gap-2 text-sm text-ink-soft"><Loader2 className="size-4 animate-spin" aria-hidden />{tf('online.live.waiting', { host: portalHost })}</p>
          </section>
        )}

        {current && <LiveScreen page={current} />}

        {extension === 'present' && others.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-ink-soft">{t('online.live.otherSites')}</span>
            {others.map((p) => (
              <button key={p.tabId} type="button" onClick={() => setPicked(p.tabId)} className="cursor-pointer rounded-full bg-surface px-3 py-1 font-semibold ring-1 ring-line hover:bg-surface-2">
                {p.scan.page.host}
              </button>
            ))}
          </div>
        )}
      </div>

      <p className="mt-6 flex items-start gap-2 text-xs text-ink-soft"><Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />{t('online.live.privacy')}</p>

      <section className="mt-8 border-t border-line pt-5">
        <h2 className="text-sm font-semibold">{t('online.live.sources')}</h2>
        <ul className="mt-2 space-y-1.5 text-sm">
          {guide.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-primary hover:underline">{s.title}<ExternalLink className="size-3.5" aria-hidden /></a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** The screen the person has open on the portal: its real boxes, with Civic AI's help for each. */
function LiveScreen({ page }: { page: LivePage }) {
  const { t, tf, language } = useI18n();
  const reduce = useReducedMotion();
  const { guide, error } = useLiveGuide(page.scan, language);
  const byId = React.useMemo(() => new Map(guide?.fields.map((f) => [f.id, f])), [guide]);
  const cards = React.useRef(new Map<string, HTMLElement>());

  React.useEffect(() => {
    if (page.focus) cards.current.get(page.focus)?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  }, [page.focus, reduce]);

  const { scan } = page;
  const contentGuide = scan.contentGuide;
  const effectiveService = guide?.service ?? contentGuide?.service;
  return (
    <section aria-live="polite" className="rounded-(--radius-card) bg-surface p-5 shadow-soft">
      <p className="flex items-center gap-2 text-xs font-semibold text-ok">
        <span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-ok opacity-60 motion-reduce:hidden" /><span className="relative inline-flex size-2.5 rounded-full bg-ok" /></span>
        {tf('online.live.liveFrom', { host: scan.page.host })}
        <span className="truncate font-normal text-ink-soft">{scan.path}</span>
      </p>
      <h2 className="mt-2 text-xl font-bold">{guide?.formTitle || contentGuide?.title || scan.page.headings[0] || scan.page.title}</h2>
      {scan.page.headings.length > 0 && <p className="mt-0.5 text-sm text-ink-soft">{scan.page.headings.join(' · ')}</p>}
      {(guide?.formPurpose || contentGuide?.summary) && <p className="mt-2">{guide?.formPurpose || contentGuide?.summary}</p>}

      {contentGuide && contentGuide.keyPoints.length > 0 && (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
          {contentGuide.keyPoints.map((kp, idx) => (
            <li key={`${kp.title}-${idx}`}>{kp.title ? <strong>{kp.title}: </strong> : null}{kp.detail}</li>
          ))}
        </ul>
      )}
      {contentGuide && contentGuide.steps.length > 0 && (
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
          {contentGuide.steps.map((step, idx) => <li key={`${idx}-${step.slice(0, 20)}`}>{step}</li>)}
        </ol>
      )}

      {!guide && !contentGuide && !error && scan.fields.length > 0 && (
        <p role="status" className="mt-3 flex items-center gap-2 rounded-xl bg-primary-tint px-3 py-2 text-sm text-primary"><Sparkles className="size-4" aria-hidden />{t('online.live.reading')}</p>
      )}
      {error && <p role="alert" className="mt-3 rounded-xl bg-warn-tint px-3 py-2 text-sm text-warn">{t('online.live.failed')}</p>}

      {effectiveService && effectiveService.mandatoryDocuments.length > 0 && (
        <div className="mt-4 rounded-xl bg-surface-2 p-3 text-sm">
          <p className="font-semibold">{t('online.live.bring')}</p>
          <ul className="mt-1 list-disc pl-5">{effectiveService.mandatoryDocuments.map((d) => <li key={d}>{d}</li>)}</ul>
        </div>
      )}

      {scan.fields.length === 0 && !contentGuide ? (
        <p className="mt-4 rounded-xl bg-surface-2 p-4 text-sm">{t('online.live.noFields')}</p>
      ) : scan.fields.length > 0 ? (
        <ol className="mt-5 space-y-3">
          {scan.fields.map((field, i) => (
            <li key={field.id} ref={(el) => { if (el) cards.current.set(field.id, el); else cards.current.delete(field.id); }}>
              <LiveFieldCard field={field} help={byId.get(field.id)} n={i + 1} active={page.focus === field.id} showOriginal={language !== 'en'} />
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}

function LiveFieldCard({ field, help, n, active, showOriginal }: { field: LiveField; help?: LiveGuideField; n: number; active: boolean; showOriginal: boolean }) {
  const { t } = useI18n();
  const label = help?.translatedLabel || field.label;
  return (
    <article className={cn('rounded-xl p-4 ring-1 transition-shadow', active ? 'bg-primary-tint ring-2 ring-primary' : 'bg-paper ring-line')}>
      <div className="flex items-start gap-3">
        <span className={cn('grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold', active ? 'bg-primary text-primary-ink' : 'bg-ink text-paper')}>{n}</span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">
            {label}
            {(help?.required ?? field.required) && <span className="ml-2 text-xs font-medium text-wrong">{t('online.required')}</span>}
          </h3>
          {showOriginal && label !== field.label && <p className="text-xs text-ink-soft">{t('online.live.asOnSite')}: “{field.label}”</p>}
          {active && <p className="mt-1 text-xs font-semibold text-primary">{t('online.live.focusHere')}</p>}
          {help?.whatToWrite && <p className="mt-2">{help.whatToWrite}</p>}
          {help?.example && (
            <p className="mt-2 text-sm"><span className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{t('online.example')}</span> <span className="ml-1 rounded bg-surface px-1.5 py-0.5 font-medium text-[#1d3f8f]">{help.example}</span></p>
          )}
          {field.options && field.options.length > 0 && (
            <p className="mt-2 text-xs text-ink-soft">{t('online.live.choices')}: {field.options.join(' · ')}</p>
          )}
          {help?.caution && <p className="mt-2 flex items-start gap-1.5 text-sm text-warn"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{help.caution}</p>}
        </div>
      </div>
    </article>
  );
}
