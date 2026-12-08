import * as React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Loader2, Mic, Search, Square } from 'lucide-react';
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

type Outcome =
  | { kind: 'idle' }
  | { kind: 'finding' }
  | { kind: 'choices'; services: GovernmentService[] }
  | { kind: 'none'; closest: GovernmentService[]; failed?: boolean };

export default function HomePage() {
  const { t, language } = useI18n();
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
      if (services.length === 1 || (services.length > 1 && matches[0].confidence === 'high' && matches[1]?.confidence !== 'high')) {
        return open(services[0].id);
      }
      if (services.length > 1) return setOutcome({ kind: 'choices', services });
      setOutcome({ kind: 'none', closest: ranked.suggestions.length ? ranked.suggestions : popular() });
    } catch {
      if (controller.signal.aborted) return;
      setOutcome({ kind: 'none', closest: ranked.suggestions.length ? ranked.suggestions : popular(), failed: true });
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

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-stretch pt-[6vh] sm:pt-[10vh]">
      <h1 className="text-center text-[32px] font-bold leading-tight tracking-tight text-balance">{t('home.title')}</h1>
      <p className="mt-2 text-center text-base text-ink-soft text-balance">{t('home.subtitle')}</p>

      <form
        role="search"
        className="relative mt-8"
        onSubmit={(e) => { e.preventDefault(); void submit(); }}
      >
        <div className="flex items-center gap-1 rounded-(--radius-card) bg-surface p-1.5 pl-4 shadow-soft focus-within:ring-2 focus-within:ring-primary">
          <Search className="size-5 shrink-0 text-ink-soft" aria-hidden />
          <input
            ref={inputRef}
            value={recording && voice.interimTranscript ? voice.interimTranscript : text}
            onChange={(e) => { setText(e.target.value); setOutcome({ kind: 'idle' }); setActiveIndex(-1); }}
            onKeyDown={onKeyDown}
            placeholder={t('home.placeholder')}
            aria-label={t('home.inputLabel')}
            role="combobox"
            aria-expanded={showSuggestions}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
            autoComplete="off"
            enterKeyHint="go"
            maxLength={300}
            className="h-12 min-w-0 flex-1 bg-transparent px-2 text-base text-ink outline-none placeholder:text-ink-soft/80"
          />
          {voice.supported && (
            <button
              type="button"
              onClick={voice.toggle}
              aria-label={recording ? t('home.micStop') : t('home.micStart')}
              aria-pressed={recording}
              className={cn(
                'grid size-11 shrink-0 place-items-center rounded-(--radius-control) transition-colors focus-visible:outline-2 focus-visible:outline-primary cursor-pointer',
                recording ? 'bg-wrong-tint text-wrong' : 'text-ink-soft hover:bg-surface-2 hover:text-ink'
              )}
            >
              {recording ? <Square className="size-4 fill-current" aria-hidden /> : <Mic className="size-5" aria-hidden />}
            </button>
          )}
          <button
            type="submit"
            disabled={!text.trim() || busy}
            aria-label={t('home.go')}
            className="grid size-11 shrink-0 place-items-center rounded-(--radius-control) bg-primary text-primary-ink transition-[filter] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-40 cursor-pointer"
          >
            {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <ArrowRight className="size-5" aria-hidden />}
          </button>
        </div>

        {showSuggestions && (
          <ul
            id={listId}
            role="listbox"
            aria-label={t('home.suggestions')}
            className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-(--radius-card) bg-surface py-1 shadow-soft"
          >
            {local.suggestions.map((service, i) => (
              <li key={service.id} id={`${listId}-${i}`} role="option" aria-selected={i === activeIndex}>
                <button
                  type="button"
                  onClick={() => open(service.id)}
                  onMouseEnter={() => setActiveIndex(i)}
                  className={cn('flex w-full items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer', i === activeIndex && 'bg-surface-2')}
                >
                  <span className="min-w-0 truncate font-medium">{serviceName(service, language)}</span>
                  {formCodeOf(service) && <span className="shrink-0 rounded-md bg-surface-2 px-2 py-0.5 text-xs font-semibold text-ink-soft">{formCodeOf(service)}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </form>

      <p aria-live="polite" className="mt-2 min-h-5 text-center text-sm text-ink-soft">
        {recording ? t('home.listening') : voice.status === 'transcribing' ? t('home.transcribing') : outcome.kind === 'finding' ? t('home.finding') : voice.error}
      </p>

      <AnimatePresence mode="wait">
        {outcome.kind === 'choices' && (
          <motion.section key="choices" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4">
            <h2 className="text-lg font-semibold">{t('home.didYouMean')}</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {outcome.services.map((s) => <Chip key={s.id} onClick={() => open(s.id)}>{serviceName(s, language)}</Chip>)}
            </div>
          </motion.section>
        )}
        {outcome.kind === 'none' && (
          <motion.section key="none" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 rounded-(--radius-card) bg-surface p-5 shadow-soft">
            <h2 className="text-lg font-semibold">{t('home.noMatchTitle')}</h2>
            <p className="mt-1 text-sm text-ink-soft">{outcome.failed ? t('home.intentFailed') : t('home.noMatchBody')}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {outcome.closest.slice(0, 4).map((s) => <Chip key={s.id} onClick={() => open(s.id)}>{serviceName(s, language)}</Chip>)}
            </div>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('civicready:ask', { detail: { question: text } }))}
              className="mt-4 text-sm font-semibold text-primary underline-offset-4 hover:underline cursor-pointer"
            >
              {t('home.askInstead')}
            </button>
          </motion.section>
        )}
      </AnimatePresence>

      {outcome.kind === 'idle' && (
        <section className="mt-6" aria-label={t('home.quickPicks')}>
          <div className="flex flex-wrap justify-center gap-2">
            {popular().map((s) => (
              <Chip key={s.id} onClick={() => open(s.id)}>{serviceName(s, language)}</Chip>
            ))}
          </div>
        </section>
      )}

      <ResumeCard className="mt-10" />

      <p className="mt-10 text-center text-sm">
        <Link to="/browse" className="font-semibold text-primary underline-offset-4 hover:underline">{t('shell.browse')}</Link>
      </p>
    </div>
  );
}

function popular(): GovernmentService[] {
  return popularServiceIds.map((id) => supportedServices.find((s) => s.id === id)).filter((s): s is GovernmentService => Boolean(s));
}
