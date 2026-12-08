import * as React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ExternalLink, Link2, MessageCircleQuestion, PenLine, Printer } from 'lucide-react';
import type { FormField, FormMap } from '@/src/data/forms/schema';
import { findRequirement } from '@/src/data/services/registry';
import { useI18n } from '@/src/lib/i18n';
import { usePdfPageImages } from '@/src/lib/media/pdf';
import { Button } from '@/src/components/ui/button';
import { cn } from '@/src/lib/utils';
import { PageView, padBox } from './PageView';
import { fieldLabel, fieldRules, fieldWhat, formTitle, sectionTitle } from './text';

function useMediaQuery(query: string) {
  const [matches, setMatches] = React.useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  React.useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatches(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return matches;
}

function FieldCard({
  field,
  map,
  images,
  serviceId,
  active,
  onActivate,
  cardRef,
}: {
  field: FormField;
  map: FormMap;
  images: string[] | undefined;
  serviceId: string;
  active: boolean;
  onActivate?: () => void;
  cardRef?: (el: HTMLElement | null) => void;
}) {
  const { t, tf, language } = useI18n();
  const hasExample = Boolean(field.example || field.exampleParts?.length);
  return (
    <article
      ref={cardRef}
      id={`field-${field.id}`}
      tabIndex={onActivate ? 0 : undefined}
      onMouseEnter={onActivate}
      onFocus={onActivate}
      aria-label={`${field.number ?? ''} ${fieldLabel(field, language)}`}
      className={cn(
        'scroll-mt-24 rounded-(--radius-card) bg-surface p-4 shadow-soft outline-none transition-shadow sm:p-5',
        active && 'ring-2 ring-primary'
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
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{t('formGuide.whatToWrite')}</p>
          <p className="mt-0.5">{fieldWhat(field, language)}</p>
          {field.condition && <p className="mt-1 text-xs text-ink-soft">{field.condition}</p>}
        </div>

        {hasExample && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{t('formGuide.example')}</p>
            <div className="mt-1 overflow-hidden rounded-lg ring-1 ring-line">
              <PageView map={map} pageIndex={field.page} image={images?.[field.page]} frame={padBox(field.box, 6)} examples={[field]} numbers={false} />
            </div>
            <p className="mt-1 text-[11px] text-ink-soft">{t('formGuide.exampleNote')}</p>
          </div>
        )}

        {fieldRules(field, language).length > 0 && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{t('formGuide.rules')}</p>
            <ul className="mt-1 space-y-1">
              {fieldRules(field, language).map((rule) => (
                <li key={rule} className="flex gap-2"><PenLine className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />{rule}</li>
              ))}
            </ul>
          </div>
        )}

        {field.commonMistakes.length > 0 && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{t('formGuide.mistakes')}</p>
            <ul className="mt-1 space-y-1">
              {field.commonMistakes.map((m) => (
                <li key={m} className="flex gap-2"><AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warn" aria-hidden />{m}</li>
              ))}
            </ul>
          </div>
        )}

        {field.mustMatch?.map((link) => {
          const req = findRequirement(link.requirementId)?.requirement;
          if (!req) return null;
          return (
            <Link key={`${link.requirementId}-${link.fieldKey}`} to={`/helper/${serviceId}/doc/${req.id}`} className="flex items-center gap-2 rounded-lg bg-primary-tint px-3 py-2 font-medium text-primary hover:underline">
              <Link2 className="size-4 shrink-0" aria-hidden />
              {tf('formGuide.mustMatch', { document: req.title })}
            </Link>
          );
        })}

        {field.officialInstruction && (
          <a
            href={map.source.instructionsUrl ?? map.source.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-ink-soft hover:text-primary hover:underline"
          >
            {tf('formGuide.officialInstruction', { number: field.officialInstruction })}
            <ExternalLink className="size-3" aria-hidden />
          </a>
        )}
      </div>
    </article>
  );
}

/** The "exploded form": real form pages with numbered boxes + one guide card per box. */
export function FormGuide({ map, serviceId, showExample, onShowExample }: { map: FormMap; serviceId: string; showExample: boolean; onShowExample: (v: boolean) => void }) {
  const { t, tf, language } = useI18n();
  const desktop = useMediaQuery('(min-width: 1024px)');
  const debug = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debug') === 'boxes';
  const { images, error } = usePdfPageImages(map.file, map.pages.length, 1400);
  const [active, setActive] = React.useState<string | null>(null);
  const formPane = React.useRef<HTMLDivElement>(null);
  const cards = React.useRef(new Map<string, HTMLElement>());

  const examples = showExample ? map.fields : [];

  const activate = (field: FormField) => {
    setActive(field.id);
    const pane = formPane.current;
    const target = pane?.querySelector<HTMLElement>(`[data-field-id="${field.id}"]`);
    if (pane && target) {
      const delta = target.getBoundingClientRect().top - pane.getBoundingClientRect().top;
      pane.scrollTo({ top: pane.scrollTop + delta - pane.clientHeight / 3, behavior: 'smooth' });
    }
  };
  const focusCard = (field: FormField) => {
    setActive(field.id);
    cards.current.get(field.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const ask = () => window.dispatchEvent(new CustomEvent('civicready:ask', { detail: { formId: map.id, formFieldId: active ?? undefined } }));

  const toolbar = (
    <div className="screen-only flex flex-wrap items-center gap-2">
      <Button variant={showExample ? 'default' : 'outline'} size="sm" aria-pressed={showExample} onClick={() => onShowExample(!showExample)}>
        <PenLine className="size-4" aria-hidden />{showExample ? t('formGuide.hideExample') : t('formGuide.showExample')}
      </Button>
      <Button variant="outline" size="sm" onClick={() => window.print()}>
        <Printer className="size-4" aria-hidden />{t('formGuide.print')}
      </Button>
      <Button variant="soft" size="sm" onClick={ask}>
        <MessageCircleQuestion className="size-4" aria-hidden />{t('formGuide.askAbout')}
      </Button>
      <span className="ml-auto text-xs text-ink-soft">{tf('formGuide.fieldCount', { count: map.fields.length })}</span>
    </div>
  );

  const card = (field: FormField, interactive: boolean) => (
    <FieldCard
      key={field.id}
      field={field}
      map={map}
      images={images}
      serviceId={serviceId}
      active={active === field.id}
      onActivate={interactive ? () => activate(field) : undefined}
      cardRef={(el) => { if (el) cards.current.set(field.id, el); else cards.current.delete(field.id); }}
    />
  );

  return (
    <div>
      {toolbar}
      {error && <p className="mt-4 rounded-xl bg-warn-tint p-3 text-sm text-warn">{t('formGuide.loadFailed')}</p>}

      <div className="screen-only mt-4">
        {desktop ? (
          <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-6">
            <div ref={formPane} className="sticky top-20 h-[calc(100dvh-7rem)] space-y-4 overflow-y-auto rounded-(--radius-card) bg-surface-2 p-3">
              {map.pages.map((page) => (
                <PageView
                  key={page.index}
                  map={map}
                  pageIndex={page.index}
                  image={images?.[page.index]}
                  label={tf('formGuide.page', { number: page.index + 1 })}
                  className="rounded-lg shadow-soft"
                  highlights={map.fields.filter((f) => f.page === page.index).map((field) => ({ field, active: active === field.id }))}
                  examples={examples.filter((f) => f.page === page.index)}
                  debug={debug}
                  onBoxClick={focusCard}
                />
              ))}
            </div>
            <div className="space-y-6">
              {map.sections.map((section) => (
                <section key={section.id} aria-label={sectionTitle(section, language)} className="space-y-3">
                  <h3 className="text-lg font-semibold">{sectionTitle(section, language)}</h3>
                  {map.fields.filter((f) => f.sectionId === section.id).map((f) => card(f, true))}
                </section>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {map.sections.map((section) => (
              <section key={section.id} aria-label={sectionTitle(section, language)} className="space-y-3">
                <h3 className="text-lg font-semibold">{sectionTitle(section, language)}</h3>
                <div className="overflow-hidden rounded-(--radius-card) shadow-soft">
                  <PageView
                    map={map}
                    pageIndex={section.page}
                    image={images?.[section.page]}
                    frame={padBox(section.box, 4)}
                    highlights={map.fields.filter((f) => f.sectionId === section.id).map((field) => ({ field, active: active === field.id }))}
                    examples={examples.filter((f) => f.sectionId === section.id)}
                    debug={debug}
                    onBoxClick={focusCard}
                  />
                </div>
                {map.fields.filter((f) => f.sectionId === section.id).map((f) => card(f, false))}
              </section>
            ))}
          </div>
        )}
      </div>

      {/* Practice copy: the form pages with numbers (and examples if shown), then a page of guides. */}
      <div className="print-only">
        {map.pages.map((page) => (
          <div key={page.index} className="print-page">
            <PageView map={map} pageIndex={page.index} image={images?.[page.index]} highlights={map.fields.filter((f) => f.page === page.index).map((field) => ({ field }))} examples={examples.filter((f) => f.page === page.index)} />
          </div>
        ))}
        <h2 className="mt-4 text-lg font-bold">{tf('formGuide.printGuideTitle', { form: formTitle(map, language) })}</h2>
        <ol className="mt-2 space-y-1.5 text-[11px] leading-snug">
          {map.fields.map((f) => (
            <li key={f.id}>
              <strong>{f.number} {fieldLabel(f, language)}</strong> — {fieldWhat(f, language)} {fieldRules(f, language).length > 0 && <em>({fieldRules(f, language).join('; ')})</em>}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
