import * as React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CircleSlash, ExternalLink, Info, Link2, PenLine } from 'lucide-react';
import type { FormField, FormMap } from '@/src/data/forms/schema';
import type { Box } from '@/src/types';
import { findRequirement } from '@/src/data/services/registry';
import { useI18n } from '@/src/lib/i18n';
import { cn } from '@/src/lib/utils';
import { FieldAsk } from './FieldAsk';
import { PageView, padBox } from './PageView';
import { fieldLabel, fieldRules, resolvedWhat } from './text';

const Heading = ({ children }: { children: React.ReactNode }) => (
  <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{children}</p>
);

const MIN_CROP_ASPECT = 2.4;

/** The crop around a box: padded, and widened around narrow or tall boxes so it is landscape and shows context. */
function cropFrame(map: FormMap, field: FormField): Box {
  const [y0, x0, y1, x1] = padBox(field.box, 6);
  const page = map.pages.find((p) => p.index === field.page) ?? map.pages[0];
  const heightPt = ((y1 - y0) / 1000) * page.heightPt;
  const wantWidth = Math.min(1000, ((heightPt * MIN_CROP_ASPECT) / page.widthPt) * 1000);
  if (x1 - x0 >= wantWidth) return [y0, x0, y1, x1];
  const mid = (x0 + x1) / 2;
  const left = Math.max(0, Math.min(1000 - wantWidth, mid - wantWidth / 2));
  return [y0, left, y1, left + wantWidth];
}

/** Keep a crop at most ~9rem tall (small boxes would otherwise blow up to full card width). */
function cropMaxWidth(map: FormMap, pageIndex: number, frame: Box): string {
  const [y0, x0, y1, x1] = frame;
  const page = map.pages.find((p) => p.index === pageIndex) ?? map.pages[0];
  const aspect = ((x1 - x0) * page.widthPt) / Math.max(1, (y1 - y0) * page.heightPt);
  return `${(aspect * 9).toFixed(2)}rem`;
}

/** One box of the form: what to write (personalised), example, options explained, rules, mistakes, and Ask. */
export function FieldCard({
  field, map, images, serviceId, active, onActivate, cardRef, formAnswers = {}, onAnswer, compact, noAsk,
}: {
  field: FormField;
  map: FormMap;
  images: string[] | undefined;
  serviceId: string;
  active?: boolean;
  onActivate?: () => void;
  cardRef?: (el: HTMLElement | null) => void;
  formAnswers?: Record<string, string>;
  onAnswer?: (askId: string, value: string) => void;
  /** Used inside the fix guide: no Ask/links chrome around the essentials. */
  compact?: boolean;
  noAsk?: boolean;
}) {
  const { t, tf, language, tc } = useI18n();
  const [option, setOption] = React.useState<number | null>(null);
  const what = resolvedWhat(field, language, formAnswers);
  const hasExample = Boolean(field.example || field.exampleParts?.length) && !what.skip;
  const showExample = hasExample || Boolean(field.options?.length);

  return (
    <article
      ref={cardRef}
      id={`field-${field.id}`}
      tabIndex={onActivate ? 0 : undefined}
      onMouseEnter={onActivate}
      onFocus={onActivate}
      aria-label={`${field.number ?? ''} ${fieldLabel(field, language)}`}
      className={cn(
        'scroll-mt-24 rounded-(--radius-card) bg-surface p-4 shadow-soft outline-none transition-[box-shadow,opacity] sm:p-5',
        active && 'ring-2 ring-primary',
        what.skip && 'opacity-75'
      )}
    >
      <header className="flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-sm font-bold text-paper">{field.number ?? '•'}</span>
        <div className="min-w-0 flex-1">
          <h4 className="font-semibold leading-snug">{fieldLabel(field, language)}</h4>
          <p className="text-xs text-ink-soft">{field.officialLabel}</p>
        </div>
        {field.required !== 'always' && (
          <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-ink-soft">
            {field.required === 'conditional' ? t('formGuide.conditional') : t('formGuide.optional')}
          </span>
        )}
      </header>

      <div className="mt-3 space-y-3 text-sm">
        {field.ask && (
          <fieldset className="rounded-xl bg-primary-tint/60 p-3">
            <legend className="sr-only">{tc(field.ask.question)}</legend>
            <p className="font-semibold text-ink">{tc(field.ask.question)}</p>
            <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={tc(field.ask.question)}>
              {field.ask.options.map((o) => {
                const on = formAnswers[field.ask!.id] === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={!onAnswer}
                    onClick={() => onAnswer?.(field.ask!.id, o.value)}
                    className={cn('cursor-pointer rounded-full px-3 py-1.5 text-sm font-medium ring-1 transition-colors',
                      on ? 'bg-primary text-white ring-primary' : 'bg-surface text-ink ring-line hover:ring-primary')}
                  >
                    {tc(o.label)}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        <div>
          <div className="flex items-center gap-2">
            <Heading>{t('formGuide.whatToWrite')}</Heading>
            {!compact && !noAsk && <FieldAsk map={map} field={field} answers={formAnswers} />}
          </div>
          {what.skip ? (
            <p className="mt-0.5 flex items-center gap-2 font-medium text-ok"><CircleSlash className="size-4" aria-hidden />{what.text}</p>
          ) : (
            <p className="mt-0.5">{what.text}</p>
          )}
          {field.condition && !field.ask && <p className="mt-1 text-xs text-ink-soft">{field.condition}</p>}
        </div>

        {showExample && (
          <div>
            <Heading>{t('formGuide.example')}</Heading>
            <div className="mt-1 overflow-hidden rounded-lg ring-1 ring-line" style={{ maxWidth: cropMaxWidth(map, field.page, cropFrame(map, field)) }}>
              <PageView
                map={map}
                pageIndex={field.page}
                image={images?.[field.page]}
                frame={cropFrame(map, field)}
                examples={hasExample ? [field] : []}
                numbers={false}
                marks={option !== null && field.options?.[option] ? [field.options[option].box] : []}
              />
            </div>
            {hasExample && <p className="mt-1 text-[11px] text-ink-soft">{t('formGuide.exampleNote')}</p>}
          </div>
        )}

        {field.options && field.options.length > 0 && (
          <div>
            <Heading>{t('formGuide.options')}</Heading>
            <ul className="mt-1 grid gap-1.5 sm:grid-cols-2">
              {field.options.map((o, i) => (
                <li key={o.label}>
                  <button
                    type="button"
                    onMouseEnter={() => setOption(i)}
                    onMouseLeave={() => setOption(null)}
                    onFocus={() => setOption(i)}
                    onBlur={() => setOption(null)}
                    onClick={() => setOption((v) => (v === i ? null : i))}
                    aria-describedby={`${field.id}-opt-${i}`}
                    className={cn('group w-full cursor-help rounded-lg px-2.5 py-2 text-left ring-1 transition-colors',
                      option === i ? 'bg-primary-tint ring-primary' : 'bg-surface-2/60 ring-transparent hover:ring-line')}
                  >
                    <span className="flex items-center gap-1.5 font-semibold"><Info className="size-3.5 text-primary" aria-hidden />{tc(o.label)}</span>
                    <span id={`${field.id}-opt-${i}`} className={cn('mt-0.5 block text-xs text-ink-soft', option === i ? 'text-ink' : 'line-clamp-1')}>{tc(o.explain)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {!what.skip && fieldRules(field, language).length > 0 && (
          <div>
            <Heading>{t('formGuide.rules')}</Heading>
            <ul className="mt-1 space-y-1">
              {fieldRules(field, language).map((rule) => (
                <li key={rule} className="flex gap-2"><PenLine className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />{rule}</li>
              ))}
            </ul>
          </div>
        )}

        {!what.skip && !compact && field.commonMistakes.length > 0 && (
          <div>
            <Heading>{t('formGuide.mistakes')}</Heading>
            <ul className="mt-1 space-y-1">
              {field.commonMistakes.map((m) => tc(m)).map((m) => (
                <li key={m} className="flex gap-2"><AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warn" aria-hidden />{m}</li>
              ))}
            </ul>
          </div>
        )}

        {!compact && field.mustMatch?.map((link) => {
          const req = findRequirement(link.requirementId)?.requirement;
          if (!req) return null;
          return (
            <Link key={`${link.requirementId}-${link.fieldKey}`} to={`/helper/${serviceId}/doc/${req.id}`} className="flex items-center gap-2 rounded-lg bg-primary-tint px-3 py-2 font-medium text-primary hover:underline">
              <Link2 className="size-4 shrink-0" aria-hidden />
              {tf('formGuide.mustMatch', { document: req.title })}
            </Link>
          );
        })}

        {!compact && field.officialInstruction && (
          <a href={map.source.instructionsUrl ?? map.source.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-ink-soft hover:text-primary hover:underline">
            {tf('formGuide.officialInstruction', { number: field.officialInstruction })}
            <ExternalLink className="size-3" aria-hidden />
          </a>
        )}
      </div>
    </article>
  );
}
