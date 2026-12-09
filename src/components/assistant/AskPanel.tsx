import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, ImagePlus, Loader2, Mic, Radio, Send, Square, X } from 'lucide-react';
import { GlassLogoMark } from '@/src/components/ui/glass-logo-button';
import { useVoiceInput } from '@/src/lib/voice/voiceClient';
import { imageFromTransfer } from '@/src/lib/media/filledSample';
import { openImage } from '@/src/components/ui/image-viewer';
import { HelperOffer } from './HelperOffer';
import { askAboutScreenshot, ScreenshotAnswer, type ScreenshotResult } from './ScreenshotAnswer';
import { CivicApiError, civicApi } from '@/src/lib/api/civicApi';
import { useI18n } from '@/src/lib/i18n';
import { assistantUrl } from '@/src/lib/assistant';
import { findRequirement, findService } from '@/src/data/services/registry';
import { usePacks } from '@/src/features/packs/PacksContext';
import { cn } from '@/src/lib/utils';
import { stripMarkdown } from '@/src/lib/markdown/parseMarkdown';

export interface PanelContext {
  /** Unset outside a helper: Civic AI answers in general. */
  serviceId?: string;
  requirementId?: string;
  formId?: string;
  formFieldId?: string;
}
type Turn = { role: 'user' | 'assistant'; content: string; followUps?: string[]; failed?: boolean; image?: string; shot?: ScreenshotResult; serviceId?: string };

/**
 * Civic AI beside the helper: opens over the right edge (bottom sheet on phones) so the person keeps their
 * place in the form. Form questions go to the form assistant; anything else to the grounded service chat.
 */
export function AskPanel({ open, context, initialQuestion, initialImage, onClose }: {
  open: boolean;
  context: PanelContext;
  initialQuestion?: { text: string; nonce: number };
  /** A screenshot pasted anywhere on the site: sent as soon as the panel opens. */
  initialImage?: { file: File; nonce: number };
  onClose: () => void;
}) {
  const { t, tf, language } = useI18n();
  const reduce = useReducedMotion();
  const navigate = useNavigate();
  const { packForService } = usePacks();
  const [turns, setTurns] = React.useState<Turn[]>([]);
  const [draft, setDraft] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);

  const fileRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  /** A picture waiting to be sent with the person's question (pasting doesn't send it). */
  const [staged, setStaged] = React.useState<{ file: File; url: string } | null>(null);
  const stage = React.useCallback((file: File) => {
    setStaged((prev) => { if (prev) URL.revokeObjectURL(prev.url); return { file, url: URL.createObjectURL(file) }; });
    window.setTimeout(() => inputRef.current?.focus(), 30);
  }, []);
  const service = context.serviceId ? findService(context.serviceId)?.service : undefined;
  const requirement = context.requirementId && context.serviceId ? findRequirement(context.requirementId, context.serviceId)?.requirement : undefined;
  const formId = context.formId ?? requirement?.formId;
  const topic = requirement?.title ?? service?.name ?? '';

  // A new document or service starts a new conversation.
  const scope = `${context.serviceId}|${context.requirementId ?? ''}`;
  React.useEffect(() => { setTurns([]); }, [scope]);

  // Room for the panel: the page narrows instead of being covered (desktop only).
  React.useEffect(() => {
    document.documentElement.toggleAttribute('data-ask-panel', open);
    if (open) window.setTimeout(() => inputRef.current?.focus(), 50);
    return () => document.documentElement.removeAttribute('data-ask-panel');
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  React.useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: reduce ? 'auto' : 'smooth' });
  }, [turns, busy, reduce]);

  const send = React.useCallback(async (text: string) => {
    const question = text.trim();
    if (!question || busy) return;
    setDraft('');
    const history = turns.filter((x) => !x.failed && x.content).map((x) => ({ role: x.role, content: x.content }));
    setTurns((prev) => [...prev, { role: 'user', content: question }]);
    setBusy(true);
    try {
      if (formId && context.serviceId) {
        const answers = packForService(context.serviceId)?.formAnswers;
        const r = await civicApi.formAssist({ formId, fieldId: context.formFieldId, question, language, answers });
        setTurns((prev) => [...prev, { role: 'assistant', content: r.answer, followUps: r.followUps }]);
      } else {
        const scoped = requirement ? `${question}\n\n(About: ${requirement.title})` : question;
        const r = await civicApi.chat({ message: scoped, language, serviceId: context.serviceId, history: history.slice(-6) });
        const followUps = r.structuredCard?.followUpOptions?.map((o) => o.prompt).slice(0, 3);
        setTurns((prev) => [...prev, { role: 'assistant', content: r.content, followUps, serviceId: r.detectedServiceId }]);
      }
    } catch (e) {
      setTurns((prev) => [...prev, { role: 'assistant', content: e instanceof Error ? e.message : String(e), failed: true }]);
    } finally {
      setBusy(false);
    }
  }, [busy, turns, formId, packForService, context.serviceId, context.formFieldId, language, requirement]);

  const sendImage = React.useCallback(async (file: File, image: string) => {
    if (busy) return;
    const question = draft.trim();
    setDraft('');
    setStaged(null);
    setTurns((prev) => [...prev, { role: 'user', content: question, image }]);
    setBusy(true);
    try {
      try {
        const shot = await askAboutScreenshot(file, { language, serviceId: context.serviceId, question: question || undefined });
        setTurns((prev) => [...prev, { role: 'assistant', content: '', shot }]);
      } catch (e) {
        if (!(e instanceof CivicApiError && (e.code === 'NOT_A_FORM' || e.code === 'NOTHING_FOUND'))) throw e;
        // Not a form (a photo of an ID, a letter…): Civic AI reads the picture and answers about it.
        const imageContext = await civicApi.analyzeChatImage(file, language);
        const r = await civicApi.chat({
          message: question || t('assistant.imageReadyPrompt'),
          language,
          serviceId: context.serviceId ?? imageContext.detectedServiceId,
          imageContext,
          history: turns.filter((x) => !x.failed && x.content).map((x) => ({ role: x.role, content: x.content })).slice(-6),
        });
        const followUps = r.structuredCard?.followUpOptions?.map((o) => o.prompt).slice(0, 3);
        setTurns((prev) => [...prev, { role: 'assistant', content: r.content, followUps }]);
      }
    } catch (e) {
      setTurns((prev) => [...prev, { role: 'assistant', content: e instanceof Error ? e.message : String(e), failed: true }]);
    } finally {
      setBusy(false);
    }
  }, [busy, draft, language, context.serviceId, t, turns]);

  const voice = useVoiceInput({
    language,
    autoDetectLanguage: false,
    aiConfigured: true,
    onTranscript: (text) => setDraft((prev) => [prev.trim(), text].filter(Boolean).join(' ')),
    messages: {
      unsupported: t('assistant.voiceUnsupported'),
      permissionDenied: t('assistant.voicePermissionDenied'),
      noSpeech: t('assistant.voiceNoSpeech'),
      failed: t('assistant.voiceFailed'),
    },
  });
  const recording = voice.status === 'recording';

  const lastImageNonce = React.useRef<number>(-1);
  React.useEffect(() => {
    if (open && initialImage && initialImage.nonce !== lastImageNonce.current) {
      lastImageNonce.current = initialImage.nonce;
      stage(initialImage.file);
    }
  }, [open, initialImage, stage]);

  const lastNonce = React.useRef<number>(-1);
  React.useEffect(() => {
    if (open && initialQuestion && initialQuestion.nonce !== lastNonce.current) {
      lastNonce.current = initialQuestion.nonce;
      void send(initialQuestion.text);
    }
  }, [open, initialQuestion, send]);

  const starters = formId
    ? [t('askPanel.starterForm1'), t('askPanel.starterForm2'), t('askPanel.starterForm3')]
    : [t('askPanel.starter1'), t('askPanel.starter2'), t('askPanel.starter3')];
  const lastUser = [...turns].reverse().find((x) => x.role === 'user')?.content;

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          key="ask-panel"
          role="complementary"
          aria-label={t('askPanel.title')}
          initial={reduce ? { opacity: 0 } : { opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, x: 24 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          onDragOver={(e) => { if ([...e.dataTransfer.items].some((i) => i.type.startsWith('image/'))) { e.preventDefault(); setDragging(true); } }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { const f = imageFromTransfer(e.dataTransfer); setDragging(false); if (f) { e.preventDefault(); stage(f); } }}
          className={cn(
            dragging && 'ring-4 ring-primary/40',
            'fixed z-50 flex flex-col bg-surface shadow-[0_20px_60px_-20px_rgb(0_0_0/0.35)] no-print',
            'inset-x-0 bottom-0 h-[78dvh] rounded-t-3xl border-t border-line',
            'lg:inset-x-auto lg:top-[76px] lg:right-3 lg:bottom-3 lg:h-auto lg:w-[400px] lg:rounded-3xl lg:border',
          )}
        >
          <header className="flex items-start gap-3 border-b border-line px-4 py-3">
            <span className="grid size-9 shrink-0 place-items-center"><GlassLogoMark className="size-9" aria-hidden /></span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{t('askPanel.title')}</p>
              {topic && <p className="truncate text-xs text-ink-soft">{tf('askPanel.about', { topic })}</p>}
            </div>
            <button
              type="button"
              onClick={() => navigate(assistantUrl({ question: lastUser }))}
              title={t('askPanel.openFull')}
              aria-label={t('askPanel.openFull')}
              className="grid size-9 place-items-center rounded-full text-ink-soft hover:bg-surface-2 hover:text-ink cursor-pointer"
            >
              <ArrowUpRight className="size-5" aria-hidden />
            </button>
            <button type="button" onClick={onClose} aria-label={t('askPanel.close')} className="grid size-9 place-items-center rounded-full text-ink-soft hover:bg-surface-2 hover:text-ink cursor-pointer">
              <X className="size-5" aria-hidden />
            </button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
            {turns.length === 0 && (
              <div>
                <p className="text-sm text-ink-soft">{t('askPanel.intro')}</p>
                <p className="mt-2 rounded-xl bg-primary-tint px-3 py-2 text-xs text-primary">{t('shot.hint')}</p>
                <div className="mt-3 flex flex-col items-start gap-2">
                  {starters.map((s) => (
                    <button key={s} type="button" onClick={() => void send(s)} className="rounded-2xl bg-surface-2 px-3 py-2 text-left text-sm hover:bg-primary-tint cursor-pointer">{s}</button>
                  ))}
                </div>
              </div>
            )}
            {turns.map((turn, i) => (
              <div key={i} className={cn('flex', turn.role === 'user' ? 'justify-end' : 'justify-start')}>
                <div className={cn(
                  'whitespace-pre-line rounded-2xl px-3 py-2 text-sm',
                  turn.shot ? 'w-full' : 'max-w-[88%]',
                  turn.role === 'user' ? 'bg-primary text-primary-ink' : turn.failed ? 'bg-wrong-tint text-wrong' : 'bg-surface-2 text-ink',
                )}>
                  {turn.image && <img src={turn.image} alt={t('shot.yours')} onClick={() => openImage(turn.image!, t('shot.yours'))} className={cn('max-h-48 cursor-zoom-in rounded-lg', turn.content && 'mb-2')} />}
                  {turn.shot ? <div className="whitespace-normal"><ScreenshotAnswer result={turn.shot} compact serviceId={context.serviceId ?? turn.shot.guide.serviceId} /></div> : turn.role === 'assistant' ? stripMarkdown(turn.content) : turn.content}
                  {!turn.shot && turn.serviceId && turn.serviceId !== context.serviceId && (
                    <div className="mt-2 whitespace-normal"><HelperOffer serviceId={turn.serviceId} variant="button" /></div>
                  )}
                  {turn.role === 'assistant' && i === turns.length - 1 && !!turn.followUps?.length && (
                    <div className="mt-2 flex flex-col items-start gap-1.5">
                      {turn.followUps.map((f) => (
                        <button key={f} type="button" disabled={busy} onClick={() => void send(f)} className="rounded-xl bg-surface px-2.5 py-1.5 text-left text-xs font-semibold text-primary hover:bg-primary-tint cursor-pointer">{f}</button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {busy && <p role="status" className="flex items-center gap-2 text-sm text-ink-soft"><Loader2 className="size-4 animate-spin" aria-hidden />{t('askPanel.thinking')}</p>}
          </div>

          <div className="flex items-center gap-1 border-t border-line px-3 pt-2">
            <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} title={t('shot.attach')} aria-label={t('shot.attach')} className="grid size-9 place-items-center rounded-full text-ink-soft hover:bg-surface-2 hover:text-ink disabled:opacity-40 cursor-pointer">
              <ImagePlus className="size-5" aria-hidden />
            </button>
            {voice.supported && (
              <button type="button" disabled={busy || voice.status === 'transcribing'} onClick={() => void voice.toggle()} title={recording ? t('shot.voiceStop') : t('shot.voice')} aria-label={recording ? t('shot.voiceStop') : t('shot.voice')} aria-pressed={recording}
                className={cn('grid size-9 place-items-center rounded-full disabled:opacity-40 cursor-pointer', recording ? 'bg-wrong text-white' : 'text-ink-soft hover:bg-surface-2 hover:text-ink')}>
                {voice.status === 'transcribing' ? <Loader2 className="size-5 animate-spin" aria-hidden /> : recording ? <Square className="size-4" aria-hidden /> : <Mic className="size-5" aria-hidden />}
              </button>
            )}
            <button type="button" onClick={() => navigate(assistantUrl({ live: true }))} title={t('shot.live')} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-primary hover:bg-primary-tint cursor-pointer">
              <Radio className="size-4" aria-hidden />{t('shot.live')}
            </button>
            {voice.error && <span role="alert" className="ml-1 truncate text-xs text-wrong">{voice.error}</span>}
            <input ref={fileRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) stage(f); }} />
          </div>
          {staged && (
            <div className="flex items-center gap-2 px-3 pt-2">
              <div className="relative">
                <img src={staged.url} alt={t('shot.yours')} onClick={() => openImage(staged.url, t('shot.yours'))} className="h-14 w-14 cursor-zoom-in rounded-xl object-cover ring-1 ring-line" />
                <button type="button" onClick={() => { URL.revokeObjectURL(staged.url); setStaged(null); }} aria-label={t('shot.remove')} className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-ink text-paper cursor-pointer"><X className="size-3" aria-hidden /></button>
              </div>
              <p className="text-xs text-ink-soft">{t('shot.staged')}</p>
            </div>
          )}
          <form
            className="flex items-end gap-2 p-3 pt-2"
            onSubmit={(e) => { e.preventDefault(); if (staged) void sendImage(staged.file, staged.url); else void send(draft); }}
          >
            <textarea
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (staged) void sendImage(staged.file, staged.url); else void send(draft); } }}
              onPaste={(e) => { const f = imageFromTransfer(e.clipboardData); if (f) { e.preventDefault(); e.stopPropagation(); stage(f); } }}
              rows={1}
              maxLength={400}
              placeholder={recording ? voice.interimTranscript || t('shot.listening') : t('askPanel.placeholder')}
              aria-label={t('askPanel.placeholder')}
              className="max-h-28 min-h-11 flex-1 resize-none rounded-2xl border border-line bg-paper px-3 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-primary"
            />
            <button type="submit" disabled={busy || (!draft.trim() && !staged)} aria-label={t('askPanel.send')} className="grid size-11 place-items-center rounded-full bg-primary text-primary-ink disabled:opacity-40 cursor-pointer">
              <Send className="size-5" aria-hidden />
            </button>
          </form>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
