import * as React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, AudioLines, Globe, LayoutGrid, Loader2, Mic, Search, Sparkles, Square } from 'lucide-react';
import { onlineGuides } from '@/src/data/online';
import { ExtensionCard } from '@/src/features/online/ExtensionCard';
import { HeroCrowd } from '@/src/components/ui/hero-crowd';
import { assistantUrl } from '@/src/lib/assistant';
import { findService, supportedServices } from '@/src/data/services/registry';
import { civicApi } from '@/src/lib/api/civicApi';
import { useI18n } from '@/src/lib/i18n';
import { rankLocalIntent } from '@/src/lib/services/intent';
import { formCodeOf, popularServiceIds, serviceName } from '@/src/lib/services/display';
import { useVoiceInput } from '@/src/lib/voice/voiceClient';
import { Chip } from '@/src/components/ui/chip';
import { ResumeCard } from '@/src/features/packs/ResumeCard';
import { cn } from '@/src/lib/utils';
import type { GovernmentService } from '@/src/types';

type Outcome = { kind: 'idle' } | { kind: 'finding' };

export default function HomePage() {
  const { t, tf, language, dict: { landing } } = useI18n();
  const titleId = React.useId();
  const navigate = useNavigate();
  const [text, setText] = React.useState('');
  const [outcome, setOutcome] = React.useState<Outcome>({ kind: 'idle' });
  const [activeIndex, setActiveIndex] = React.useState(-1);
  const [voiceAi, setVoiceAi] = React.useState<boolean | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listId = React.useId();

  React.useEffect(() => {
    let live = true;
    civicApi.health().then((h) => live && setVoiceAi(h.aiFeatures?.voiceInput ?? h.aiConfigured)).catch(() => live && setVoiceAi(false));
    return () => { live = false; abortRef.current?.abort(); };
  }, []);

  const local = React.useMemo(() => rankLocalIntent(text, 5), [text]);
  const showSuggestions = text.trim().length > 0 && outcome.kind === 'idle' && local.suggestions.length > 0;

  const open = (id: string) => navigate(`/helper/${id}`);

  const submit = async (value = text) => {
    const query = value.trim();
    if (!query) return;
    const ranked = rankLocalIntent(query, 5);
    if (ranked.confident) return open(ranked.confident.serviceId);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setOutcome({ kind: 'finding' });
    try {
      const { matches } = await civicApi.intent(query, language, controller.signal);
      const services = matches.map((m) => findService(m.serviceId)?.service).filter((s): s is GovernmentService => Boolean(s));
      // Obvious → straight to its helper. Anything else → Civic AI with the question already asked.
      if (services.length === 1 && matches[0].confidence === 'high') return open(services[0].id);
      if (services.length > 1 && matches[0].confidence === 'high' && matches[1]?.confidence !== 'high') return open(services[0].id);
      navigate(assistantUrl({ question: query }));
    } catch {
      if (controller.signal.aborted) return;
      navigate(assistantUrl({ question: query }));
    }
  };

  const voice = useVoiceInput({
    language,
    autoDetectLanguage: false,
    aiConfigured: voiceAi,
    onTranscript: (transcript) => {
      setText(transcript);
      setOutcome({ kind: 'idle' });
      window.requestAnimationFrame(() => inputRef.current?.focus());
    },
    messages: {
      unsupported: t('home.voiceUnsupported'),
      permissionDenied: t('home.voicePermission'),
      noSpeech: t('home.voiceNoSpeech'),
      failed: t('home.voiceFailed'),
    },
  });

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIndex((i) => Math.min(local.suggestions.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIndex((i) => Math.max(-1, i - 1)); }
    else if (e.key === 'Escape') setActiveIndex(-1);
    else if (e.key === 'Enter' && activeIndex >= 0) { e.preventDefault(); open(local.suggestions[activeIndex].id); }
  };

  const recording = voice.status === 'recording';
  const busy = outcome.kind === 'finding' || voice.status === 'transcribing';

  const searchBox = (
    <form role="search" className="civic-hero-reveal relative w-full max-w-[38rem] text-left" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <label htmlFor={`${listId}-input`} className="block text-center font-display text-sm font-semibold text-ink sm:text-base">{t('home.title')}</label>
      <div className="civic-hero-search mt-2.5 flex items-center gap-1 rounded-2xl p-1.5 pl-3.5 focus-within:ring-2 focus-within:ring-primary">
        <Search className="size-5 shrink-0 text-ink-soft" aria-hidden />
        <div className="relative min-w-0 flex-1">
          <input
            id={`${listId}-input`}
            ref={inputRef}
            value={recording && voice.interimTranscript ? voice.interimTranscript : text}
            onChange={(e) => { setText(e.target.value); setOutcome({ kind: 'idle' }); setActiveIndex(-1); }}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded={showSuggestions}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
            autoComplete="off"
            enterKeyHint="go"
            maxLength={300}
            className="h-12 w-full bg-transparent px-2 text-base text-ink outline-none"
          />
          {!text && !recording && (
            <span aria-hidden className="pointer-events-none absolute inset-y-0 right-1 left-2 flex items-center text-base text-ink-soft">
              <span className="civic-hero-search-example truncate">{t('home.placeholder')}</span>
              <span className="civic-hero-caret ml-0.5 hidden h-4 w-px shrink-0 bg-primary opacity-0 motion-safe:block" />
            </span>
          )}
        </div>
        {voice.supported && (
          <button
            type="button"
            onClick={voice.toggle}
            aria-label={recording ? t('home.micStop') : t('home.micStart')}
            aria-pressed={recording}
            className={cn('grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-primary',
              recording ? 'bg-wrong-tint text-wrong' : 'text-ink-soft hover:bg-surface-2 hover:text-ink')}
          >
            {recording ? <Square className="size-4 fill-current" aria-hidden /> : <Mic className="size-5" aria-hidden />}
          </button>
        )}
        <button
          type="submit"
          disabled={!text.trim() || busy}
          aria-label={t('home.go')}
          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl bg-primary text-primary-ink transition-[filter] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-40"
        >
          {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <ArrowRight className="size-5" aria-hidden />}
        </button>
      </div>

      {showSuggestions && (
        <ul id={listId} role="listbox" aria-label={t('home.suggestions')} className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-(--radius-card) bg-surface py-1 shadow-soft">
          {local.suggestions.map((service, i) => (
            <li key={service.id} id={`${listId}-${i}`} role="option" aria-selected={i === activeIndex}>
              <button
                type="button"
                onClick={() => open(service.id)}
                onMouseEnter={() => setActiveIndex(i)}
                className={cn('flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left', i === activeIndex && 'bg-surface-2')}
              >
                <span className="min-w-0 truncate font-medium">{serviceName(service, language)}</span>
                {formCodeOf(service) && <span className="shrink-0 rounded-md bg-surface-2 px-2 py-0.5 text-xs font-semibold text-ink-soft">{formCodeOf(service)}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p aria-live="polite" className="mt-2 min-h-5 text-center text-sm text-ink-soft">
        {recording ? t('home.listening') : voice.status === 'transcribing' ? t('home.transcribing') : outcome.kind === 'finding' ? t('home.finding') : voice.error}
      </p>
    </form>
  );

  return (
    <>
      <section aria-labelledby={titleId} className="civic-hero relative isolate flex flex-col overflow-clip">
        <div aria-hidden="true" className="civic-hero-glow pointer-events-none absolute inset-x-0 -top-56 -z-10 h-[34rem]" />
        <div className="civic-hero-content civic-container relative z-10 flex flex-1 flex-col items-center justify-center text-center">
          <div className="civic-hero-intro flex min-w-0 flex-col items-center">
            <h1 id={titleId} className="civic-hero-reveal w-full text-balance font-display leading-[1.1] font-bold text-ink">
              {landing.heroTitle}{' '}
              <span className="relative block text-primary">
                <span className="relative inline-block">
                  {landing.heroTitleEmphasis}
                  <svg aria-hidden="true" viewBox="0 0 520 22" preserveAspectRatio="none" className="pointer-events-none absolute -bottom-2.5 left-[3%] h-3 w-[94%] overflow-visible sm:-bottom-3 sm:h-4">
                    <path className="civic-hero-underline" d="M6 15C138 1 342 2 514 12" pathLength="1" fill="none" stroke="var(--color-gold)" strokeWidth="5" strokeLinecap="round" />
                  </svg>
                </span>
              </span>
            </h1>
            <p className="civic-hero-subtitle civic-hero-reveal max-w-[36rem] text-balance text-base leading-relaxed text-ink-soft sm:text-lg">{t('home.subtitle')}</p>
          </div>

          <div className="civic-hero-actions flex w-full min-w-0 flex-col items-center">
            {searchBox}
            <div className="civic-hero-links civic-hero-reveal flex w-full max-w-2xl flex-wrap justify-center gap-2.5">
              <button type="button" onClick={() => navigate('/assistant')} className="civic-hero-cta group inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-ink shadow-[0_8px_20px_-9px_var(--color-brand-700)] hover:brightness-110 sm:text-base">
                <Sparkles className="size-4" aria-hidden />{t('home.askAi')}
              </button>
              <button type="button" onClick={() => navigate(assistantUrl({ live: true }))} className="group inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl bg-surface/90 px-5 text-sm font-semibold text-ink shadow-soft ring-1 ring-line hover:bg-surface sm:text-base">
                <span className="relative grid size-5 place-items-center">
                  <span className="absolute inset-0 animate-ping rounded-full bg-primary/25 motion-reduce:hidden" aria-hidden />
                  <AudioLines className="relative size-4 text-primary" aria-hidden />
                </span>
                {t('home.liveMode')}
              </button>
              <Link to="/services" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-surface/90 px-5 text-sm font-semibold text-ink shadow-soft ring-1 ring-line hover:bg-surface sm:text-base">
                <LayoutGrid className="size-4 text-primary" aria-hidden />{t('home.allServices')}
              </Link>
            </div>
            <div className="civic-hero-reveal flex max-w-2xl flex-wrap justify-center gap-2" aria-label={t('home.quickPicks')}>
              {popular().map((s) => <Chip key={s.id} onClick={() => open(s.id)}>{serviceName(s, language)}</Chip>)}
            </div>
            <ResumeCard className="civic-hero-reveal w-full max-w-[38rem] text-left" />
          </div>
        </div>
        <HeroCrowd />
      </section>

      <section aria-labelledby="home-online" className="civic-container mx-auto max-w-6xl py-12">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div>
            <h2 id="home-online" className="flex items-center gap-2 text-2xl font-bold"><Globe className="size-6 text-primary" aria-hidden />{t('online.homeTitle')}</h2>
            <p className="mt-1 text-ink-soft">{t('online.homeBody')}</p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {onlineGuides.map((g) => {
                const s = findService(g.serviceIds[0])?.service;
                if (!s) return null;
                return (
                  <li key={g.id}>
                    <Link to={`/helper/${s.id}/online`} className="flex h-full items-center gap-3 rounded-(--radius-card) bg-surface p-4 shadow-soft hover:bg-surface-2">
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold leading-snug">{serviceName(s, language)}</span>
                        <span className="block text-xs text-ink-soft">{new URL(g.portal.url).host} · {tf('online.stepsCount', { n: g.steps.length })}</span>
                      </span>
                      <ArrowRight className="size-4 shrink-0 text-primary" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
          <ExtensionCard />
        </div>
      </section>
    </>
  );
}

function popular(): GovernmentService[] {
  return popularServiceIds.map((id) => supportedServices.find((s) => s.id === id)).filter((s): s is GovernmentService => Boolean(s));
}
