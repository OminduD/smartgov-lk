import * as React from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, ExternalLink, Globe, Lock, MousePointerClick, PenLine } from 'lucide-react';
import { findService } from '@/src/data/services/registry';
import { onlineGuideFor } from '@/src/data/online';
import type { OnlineField, OnlineGuide, OnlineStep } from '@/src/data/online/schema';
import { checkFormat } from '@/src/lib/online/formats';
import { useI18n } from '@/src/lib/i18n';
import { serviceName } from '@/src/lib/services/display';
import { Button } from '@/src/components/ui/button';
import { cn } from '@/src/lib/utils';
import { ExtensionCard } from '@/src/features/online/ExtensionCard';

/**
 * Step-by-step guide to an online application: one screen of the official portal at a time, a practice copy of
 * that screen (filled with a fictional example, or typed into, with on-device format checks) beside a card per field.
 */
export default function OnlineGuidePage() {
  const { serviceId } = useParams();
  const [params, setParams] = useSearchParams();
  const { t, tf, tc, language } = useI18n();
  const reduce = useReducedMotion();
  const service = findService(serviceId)?.service;
  const guide = onlineGuideFor(serviceId);
  const [active, setActive] = React.useState<string | null>(null);
  const cards = React.useRef(new Map<string, HTMLElement>());

  if (!service || !guide) return <p className="py-16 text-center font-semibold">{t('helper.notFound')}</p>;

  const total = guide.steps.length;
  const raw = Number(params.get('step') ?? 0);
  const index = Number.isFinite(raw) ? Math.min(Math.max(0, raw), total + 1) : 0; // 0 = before, total+1 = after
  const go = (i: number) => { setParams({ step: String(i) }, { replace: false }); setActive(null); window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); };
  const step = index >= 1 && index <= total ? guide.steps[index - 1] : undefined;
  const host = new URL(guide.portal.url).host;

  const focusCard = (id: string) => {
    setActive(id);
    cards.current.get(id)?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  };

  return (
    <div className="mx-auto max-w-6xl">
      <Link to={`/helper/${service.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />{serviceName(service, language)}
      </Link>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold uppercase tracking-wide text-primary">{t('online.kicker')}</p>
          <h1 className="mt-1 text-2xl font-bold leading-tight sm:text-[30px]">{tc(guide.title)}</h1>
        </div>
        <a href={guide.portal.url} target="_blank" rel="noreferrer" className="inline-flex h-11 shrink-0 items-center gap-2 rounded-(--radius-control) bg-surface px-4 font-semibold shadow-soft ring-1 ring-line hover:bg-surface-2">
          <Globe className="size-4 text-primary" aria-hidden />{t('online.openPortal')}<ExternalLink className="size-3.5" aria-hidden />
        </a>
      </div>

      {!guide.reviewed && (
        <p className="mt-4 rounded-xl bg-warn-tint px-4 py-2.5 text-sm text-warn">{tf('online.unreviewed', { date: guide.verifiedAt })}</p>
      )}

      <Stepper guide={guide} index={index} onGo={go} />

      <motion.div key={index} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="mt-6">
        {index === 0 && <Before guide={guide} onStart={() => go(1)} />}
        {step && (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
            <div className="lg:sticky lg:top-20 lg:self-start">
              <PracticeScreen host={host} step={step} index={index} total={total} active={active} onFocusField={focusCard} />
            </div>
            <div>
              <h2 className="text-xl font-bold">{tc(step.title)}</h2>
              <p className="mt-1 text-ink-soft">{tc(step.intro)}</p>
              {step.fields.length === 0 && <p className="mt-4 rounded-xl bg-surface-2 p-4 text-sm">{t('online.noFields')}</p>}
              <ol className="mt-4 space-y-3">
                {step.fields.map((f, i) => (
                  <li key={f.id} ref={(el) => { if (el) cards.current.set(f.id, el); }}>
                    <FieldCard field={f} n={i + 1} active={active === f.id} onClick={() => setActive(f.id)} />
                  </li>
                ))}
              </ol>
              {(step.actions?.length || step.tips?.length) ? (
                <div className="mt-4 space-y-2">
                  {step.actions?.map((a, i) => (
                    <p key={`a${i}`} className="flex items-start gap-2 rounded-xl bg-primary-tint px-3 py-2 text-sm text-primary"><MousePointerClick className="mt-0.5 size-4 shrink-0" aria-hidden />{tc(a)}</p>
                  ))}
                  {step.tips?.map((tip, i) => (
                    <p key={`t${i}`} className="flex items-start gap-2 rounded-xl bg-surface-2 px-3 py-2 text-sm"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden />{tc(tip)}</p>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        )}
        {index === total + 1 && <After guide={guide} serviceId={service.id} />}
      </motion.div>

      <div className="mt-8 flex items-center justify-between gap-3 border-t border-line pt-5">
        <Button variant="outline" disabled={index === 0} onClick={() => go(index - 1)}><ArrowLeft className="size-4" aria-hidden />{t('online.back')}</Button>
        <span className="text-sm text-ink-soft">{index >= 1 && index <= total ? tf('online.stepOf', { n: index, total }) : ''}</span>
        {index <= total
          ? <Button onClick={() => go(index + 1)}>{index === 0 ? t('online.start') : index === total ? t('online.finish') : t('online.next')}<ArrowRight className="size-4" aria-hidden /></Button>
          : <span />}
      </div>
    </div>
  );
}

function Stepper({ guide, index, onGo }: { guide: OnlineGuide; index: number; onGo: (i: number) => void }) {
  const { t, tc } = useI18n();
  const items = [t('online.before'), ...guide.steps.map((s) => tc(s.title)), t('online.after')];
  return (
    <nav aria-label={t('online.steps')} className="mt-5 -mx-1 overflow-x-auto pb-1">
      <ol className="flex min-w-max gap-1.5 px-1">
        {items.map((label, i) => (
          <li key={i}>
            <button
              type="button"
              onClick={() => onGo(i)}
              aria-current={i === index ? 'step' : undefined}
              className={cn('flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold cursor-pointer',
                i === index ? 'bg-primary text-primary-ink' : i < index ? 'bg-ok-tint text-ok' : 'bg-surface-2 text-ink-soft hover:text-ink')}
            >
              <span className={cn('grid size-5 place-items-center rounded-full text-[10px]', i === index ? 'bg-primary-ink/20' : 'bg-surface')}>{i < index ? '✓' : i}</span>
              <span className="max-w-[11rem] truncate">{label}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function Before({ guide, onStart }: { guide: OnlineGuide; onStart: () => void }) {
  const { t, tc } = useI18n();
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
      <section className="rounded-(--radius-card) bg-surface p-5 shadow-soft">
        <h2 className="text-lg font-semibold">{t('online.haveReady')}</h2>
        <ul className="mt-3 space-y-2">
          {guide.before.map((b, i) => <li key={i} className="flex items-start gap-2 text-sm"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />{tc(b)}</li>)}
        </ul>
        <Button size="lg" className="mt-5" onClick={onStart}>{t('online.start')}<ArrowRight className="size-4" aria-hidden /></Button>
      </section>
      <ExtensionCard />
    </div>
  );
}

function After({ guide, serviceId }: { guide: OnlineGuide; serviceId: string }) {
  const { t, tc } = useI18n();
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
      <section className="rounded-(--radius-card) bg-surface p-5 shadow-soft">
        <h2 className="text-lg font-semibold">{t('online.afterTitle')}</h2>
        <ol className="mt-3 space-y-3">
          {guide.after.map((a, i) => (
            <li key={i} className="flex gap-3 text-sm">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-ink">{i + 1}</span>{tc(a)}
            </li>
          ))}
        </ol>
        <Link to={`/helper/${serviceId}`} className="mt-5 inline-flex h-11 items-center gap-2 rounded-(--radius-control) bg-primary px-5 font-semibold text-primary-ink shadow-soft">{t('online.backToChecklist')}<ArrowRight className="size-4" aria-hidden /></Link>
      </section>
      <div className="space-y-4">
        <ExtensionCard />
        <section className="rounded-(--radius-card) bg-surface p-5 shadow-soft">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-soft">{t('online.sources')}</h2>
          <ul className="mt-2 space-y-1.5 text-sm">
            {guide.sources.map((s) => (
              <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">{s.title}<ExternalLink className="size-3" aria-hidden /></a></li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

/** A practice copy of the portal screen: filled with the fictional example, or typed into (checked on this device). */
function PracticeScreen({ host, step, index, total, active, onFocusField }: {
  host: string; step: OnlineStep; index: number; total: number; active: string | null; onFocusField: (id: string) => void;
}) {
  const { t, tc } = useI18n();
  const [mode, setMode] = React.useState<'example' | 'try'>('example');
  const [values, setValues] = React.useState<Record<string, string>>({});
  React.useEffect(() => { setValues({}); }, [step.id]);
  return (
    <div className="overflow-hidden rounded-(--radius-card) bg-surface shadow-soft ring-1 ring-line">
      <div className="flex items-center gap-2 border-b border-line bg-surface-2 px-3 py-2">
        <span className="flex gap-1" aria-hidden><i className="size-2.5 rounded-full bg-wrong/60" /><i className="size-2.5 rounded-full bg-warn/60" /><i className="size-2.5 rounded-full bg-ok/60" /></span>
        <span className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md bg-surface px-2 py-1 text-xs text-ink-soft"><Lock className="size-3" aria-hidden /><span className="truncate">{host}</span></span>
      </div>
      <div className="flex items-center justify-between gap-2 px-4 pt-3">
        <span className="rounded-full bg-warn-tint px-2 py-0.5 text-[11px] font-semibold text-warn">{t('online.practice')}</span>
        <div role="tablist" className="flex rounded-full bg-surface-2 p-0.5 text-xs font-semibold">
          {(['example', 'try'] as const).map((m) => (
            <button key={m} role="tab" type="button" aria-selected={mode === m} onClick={() => setMode(m)} className={cn('rounded-full px-3 py-1 cursor-pointer', mode === m ? 'bg-surface shadow-soft' : 'text-ink-soft')}>
              {m === 'example' ? t('online.showExample') : t('online.tryIt')}
            </button>
          ))}
        </div>
      </div>
      <div className="px-4 pb-4 pt-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-soft">{index} / {total}</p>
        <h3 className="text-base font-bold">{step.screen}</h3>
        <div className="mt-3 space-y-3">
          {step.fields.map((f, i) => (
            <PracticeField
              key={f.id}
              field={f}
              n={i + 1}
              active={active === f.id}
              value={mode === 'example' ? f.example ?? '' : values[f.id] ?? ''}
              readOnly={mode === 'example'}
              onFocus={() => onFocusField(f.id)}
              onChange={(v) => setValues((s) => ({ ...s, [f.id]: v }))}
            />
          ))}
        </div>
        {step.actions?.[0] && (
          <div className="mt-4 flex justify-end"><span className="rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-ink opacity-90">{tc(step.actions[0]).replace(/^(click|press|tap)\s+/i, '').slice(0, 40)}</span></div>
        )}
      </div>
    </div>
  );
}

function PracticeField({ field, n, active, value, readOnly, onFocus, onChange }: {
  field: OnlineField; n: number; active: boolean; value: string; readOnly: boolean; onFocus: () => void; onChange: (v: string) => void;
}) {
  const { t } = useI18n();
  const [touched, setTouched] = React.useState(false);
  const problem = !readOnly && touched ? checkFormat(field.format, value) : null;
  const id = `pf-${field.id}`;
  const base = cn('w-full rounded-md border bg-white px-2.5 py-1.5 text-sm text-neutral-900 outline-none', problem ? 'border-wrong ring-2 ring-wrong/30' : active ? 'border-primary ring-2 ring-primary/30' : 'border-neutral-300', readOnly && 'font-medium text-[#1d3fbf]');
  const masked = field.kind === 'password' || field.kind === 'otp';
  let control: React.ReactNode;
  if (field.kind === 'select') {
    control = (
      <select id={id} className={base} value={value} disabled={readOnly} onFocus={onFocus} onChange={(e) => onChange(e.target.value)} onBlur={() => setTouched(true)}>
        <option value="">— {t('online.select')} —</option>
        {value && !field.options?.includes(value) && <option value={value}>{value}</option>}
        {field.options?.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    );
  } else if (field.kind === 'radio' || field.kind === 'checkbox') {
    const opts = field.options?.length ? field.options : [field.example ?? field.label];
    control = (
      <div className="flex flex-wrap gap-3 text-sm text-neutral-900" onClick={onFocus}>
        {opts.map((o) => (
          <label key={o} className="inline-flex items-center gap-1.5">
            <input type={field.kind} name={id} disabled={readOnly} checked={readOnly ? o === field.example || (field.kind === 'checkbox' && !field.options?.length) : value === o} onChange={() => onChange(o)} />{o}
          </label>
        ))}
      </div>
    );
  } else if (field.kind === 'file') {
    control = <div className={cn(base, 'flex items-center gap-2 text-neutral-500')} onClick={onFocus}><span className="rounded border border-neutral-300 bg-neutral-100 px-2 py-0.5 text-xs">{t('online.chooseFile')}</span>{readOnly ? field.example : ''}</div>;
  } else if (field.kind === 'textarea') {
    control = <textarea id={id} rows={2} className={base} value={value} readOnly={readOnly} onFocus={onFocus} onChange={(e) => onChange(e.target.value)} onBlur={() => setTouched(true)} />;
  } else {
    control = <input id={id} type={masked ? 'password' : 'text'} inputMode={field.kind === 'number' || field.kind === 'otp' ? 'numeric' : undefined} className={base} value={value} readOnly={readOnly} onFocus={onFocus} onChange={(e) => onChange(e.target.value)} onBlur={() => setTouched(true)} autoComplete="off" />;
  }
  return (
    <div className={cn('rounded-lg p-1.5 -m-1.5', active && 'bg-primary-tint/60')}>
      <label htmlFor={id} className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-ink" onClick={onFocus}>
        <span className="grid size-4 place-items-center rounded-full bg-ink text-[9px] text-paper">{n}</span>
        {field.label}{field.required && <span className="text-wrong">*</span>}
      </label>
      {control}
      {problem && <p className="mt-1 text-xs text-wrong">{t(`online.format.${problem}`)}</p>}
    </div>
  );
}

function FieldCard({ field, n, active, onClick }: { field: OnlineField; n: number; active: boolean; onClick: () => void }) {
  const { t, tc } = useI18n();
  return (
    <article onClick={onClick} className={cn('rounded-(--radius-card) bg-surface p-4 shadow-soft ring-1 transition-colors', active ? 'ring-2 ring-primary' : 'ring-transparent')}>
      <div className="flex items-start gap-3">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-paper">{n}</span>
        <div className="min-w-0">
          <h3 className="font-semibold leading-snug">{field.label}{field.required && <span className="ml-1 text-xs font-normal text-wrong">{t('online.required')}</span>}</h3>
        </div>
      </div>
      <p className="mt-2 text-sm">{tc(field.whatToEnter)}</p>
      {field.example && (
        <p className="mt-2 text-sm"><span className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{t('online.example')}</span> <span className="ml-1 rounded bg-surface-2 px-1.5 py-0.5 font-medium text-[#1d3fbf]">{field.example}</span></p>
      )}
      {field.options && field.options.length > 0 && field.kind !== 'checkbox' && (
        <p className="mt-2 text-xs text-ink-soft">{t('online.choices')}: {field.options.join(' · ')}</p>
      )}
      {field.rules?.length ? (
        <ul className="mt-2 space-y-1">{field.rules.map((r, i) => <li key={i} className="flex items-start gap-1.5 text-sm"><PenLine className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />{tc(r)}</li>)}</ul>
      ) : null}
      {field.mistakes?.length ? (
        <ul className="mt-2 space-y-1">{field.mistakes.map((m, i) => <li key={i} className="flex items-start gap-1.5 text-sm text-warn"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />{tc(m)}</li>)}</ul>
      ) : null}
    </article>
  );
}
