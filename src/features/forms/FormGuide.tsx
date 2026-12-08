import * as React from 'react';
import { ArrowRight, FileUp, MessageCircleQuestion, PenLine, Printer } from 'lucide-react';
import type { FormField, FormMap } from '@/src/data/forms/schema';
import { usePacks } from '@/src/features/packs/PacksContext';
import { useI18n } from '@/src/lib/i18n';
import { usePdfPageImages } from '@/src/lib/media/pdf';
import { Button } from '@/src/components/ui/button';
import { cn } from '@/src/lib/utils';
import { PageView, padBox } from './PageView';
import { fieldLabel, fieldRules, formTitle, resolvedWhat, sectionTitle } from './text';
import { FieldCard } from './FieldCard';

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

/** The "exploded form": real form pages with numbered boxes + one guide card per box. */
export function FormGuide({ map, serviceId, showExample, onShowExample, onCheck, onPageDifferent, pageImages, noAsk }: {
  map: FormMap;
  serviceId: string;
  showExample: boolean;
  onShowExample: (v: boolean) => void;
  /** "Let's check it": go to Add & check for this form. */
  onCheck?: () => void;
  /** "This page is different from mine": the user brings their own copy of a page. */
  onPageDifferent?: (pageIndex: number) => void;
  /** The user's own page images (replace the official render where given). */
  pageImages?: Record<number, string>;
  /** Drafted guides (no reviewed map on the server) hide the per-box Ask. */
  noAsk?: boolean;
}) {
  const { t, tf, language } = useI18n();
  const desktop = useMediaQuery('(min-width: 1024px)');
  const debug = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debug') === 'boxes';
  const allMine = map.pages.every((p) => pageImages?.[p.index]);
  const { images: official, error } = usePdfPageImages(map.file && !allMine ? map.file : undefined, map.pages.length, 1400);
  const images = React.useMemo(
    () => (official || allMine ? map.pages.map((p) => pageImages?.[p.index] ?? official?.[p.index] ?? '') : undefined),
    [official, allMine, map.pages, pageImages],
  );
  const { packForService, ensurePack, updatePack } = usePacks();
  const formAnswers = packForService(serviceId)?.formAnswers ?? {};
  const answer = async (askId: string, value: string) => {
    const pack = await ensurePack(serviceId);
    await updatePack(pack.id, (p) => ({ ...p, formAnswers: { ...p.formAnswers, [askId]: value } }));
  };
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

  const ask = () => {
    const field = map.fields.find((f) => f.id === active);
    const question = field
      ? tf('formGuide.askQuestionField', { form: formTitle(map, language), number: field.number ?? '', label: field.officialLabel })
      : tf('formGuide.askQuestionForm', { form: formTitle(map, language) });
    window.dispatchEvent(new CustomEvent('civicready:ask', { detail: { question, formId: map.id, formFieldId: active ?? undefined } }));
  };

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
      {onCheck && (
        <Button size="sm" onClick={onCheck}>{t('formGuide.letsCheck')}<ArrowRight className="size-4" aria-hidden /></Button>
      )}
    </div>
  );
  const differentButton = (pageIndex: number) => onPageDifferent && (
    <button type="button" onClick={() => onPageDifferent(pageIndex)} className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-line px-3 py-2 text-sm font-medium text-ink-soft hover:border-primary hover:text-primary">
      <FileUp className="size-4" aria-hidden />{pageImages?.[pageIndex] ? t('formGuide.pageReplaceAgain') : t('formGuide.pageDifferent')}
    </button>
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
      formAnswers={formAnswers}
      onAnswer={(id, v) => void answer(id, v)}
      noAsk={noAsk}
    />
  );

  return (
    <div>
      {toolbar}
      {error && <p className="mt-4 rounded-xl bg-warn-tint p-3 text-sm text-warn">{t('formGuide.loadFailed')}</p>}
      {map.reviewed === false && (
        <p className="mt-4 rounded-xl bg-warn-tint p-3 text-sm text-warn"><span className="font-semibold">{t('formGuide.draftBadge')}</span> {t('formGuide.draftNote')}</p>
      )}

      <div className="screen-only mt-4">
        {desktop ? (
          <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-6">
            <div ref={formPane} className="sticky top-20 h-[calc(100dvh-7rem)] space-y-4 overflow-y-auto rounded-(--radius-card) bg-surface-2 p-3">
              {map.pages.map((page) => (
                <div key={page.index} className="space-y-2">
                <PageView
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
                {differentButton(page.index)}
                </div>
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
                {map.sections.filter((s) => s.page === section.page).at(-1)?.id === section.id && differentButton(section.page)}
              </section>
            ))}
          </div>
        )}
      {onCheck && (
        <div className="screen-only mt-8 flex flex-col items-center gap-2 rounded-(--radius-card) bg-surface p-6 text-center shadow-soft">
          <p className="font-semibold">{t('formGuide.doneFilling')}</p>
          <Button size="lg" onClick={onCheck}>{t('formGuide.letsCheck')}<ArrowRight className="size-4" aria-hidden /></Button>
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
              <strong>{f.number} {fieldLabel(f, language)}</strong> — {resolvedWhat(f, language, formAnswers).text} {fieldRules(f, language).length > 0 && <em>({fieldRules(f, language).join('; ')})</em>}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
