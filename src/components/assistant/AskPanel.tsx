import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Loader2, Send, Sparkles, X } from 'lucide-react';
import { civicApi } from '@/src/lib/api/civicApi';
import { useI18n } from '@/src/lib/i18n';
import { assistantUrl } from '@/src/lib/assistant';
import { findRequirement, findService } from '@/src/data/services/registry';
import { usePacks } from '@/src/features/packs/PacksContext';
import { cn } from '@/src/lib/utils';

export interface PanelContext {
  serviceId: string;
  requirementId?: string;
  formId?: string;
  formFieldId?: string;
}
type Turn = { role: 'user' | 'assistant'; content: string; followUps?: string[]; failed?: boolean };

/**
 * Civic AI beside the helper: opens over the right edge (bottom sheet on phones) so the person keeps their
 * place in the form. Form questions go to the form assistant; anything else to the grounded service chat.
 */
export function AskPanel({ open, context, initialQuestion, onClose }: {
  open: boolean;
  context: PanelContext;
  initialQuestion?: { text: string; nonce: number };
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

  const service = findService(context.serviceId)?.service;
  const requirement = context.requirementId ? findRequirement(context.requirementId, context.serviceId)?.requirement : undefined;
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
    const history = turns.filter((x) => !x.failed).map((x) => ({ role: x.role, content: x.content }));
    setTurns((prev) => [...prev, { role: 'user', content: question }]);
    setBusy(true);
    try {
      if (formId) {
        const answers = packForService(context.serviceId)?.formAnswers;
        const r = await civicApi.formAssist({ formId, fieldId: context.formFieldId, question, language, answers });
        setTurns((prev) => [...prev, { role: 'assistant', content: r.answer, followUps: r.followUps }]);
      } else {
        const scoped = requirement ? `${question}\n\n(About: ${requirement.title})` : question;
        const r = await civicApi.chat({ message: scoped, language, serviceId: context.serviceId, history: history.slice(-6) });
        const followUps = r.structuredCard?.followUpOptions?.map((o) => o.prompt).slice(0, 3);
        setTurns((prev) => [...prev, { role: 'assistant', content: r.content, followUps }]);
      }
    } catch (e) {
      setTurns((prev) => [...prev, { role: 'assistant', content: e instanceof Error ? e.message : String(e), failed: true }]);
    } finally {
      setBusy(false);
    }
  }, [busy, turns, formId, packForService, context.serviceId, context.formFieldId, language, requirement]);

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
          className={cn(
            'fixed z-50 flex flex-col bg-surface shadow-[0_20px_60px_-20px_rgb(0_0_0/0.35)] no-print',
            'inset-x-0 bottom-0 h-[78dvh] rounded-t-3xl border-t border-line',
            'lg:inset-x-auto lg:top-[76px] lg:right-3 lg:bottom-3 lg:h-auto lg:w-[400px] lg:rounded-3xl lg:border',
          )}
        >
          <header className="flex items-start gap-3 border-b border-line px-4 py-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-tint text-primary"><Sparkles className="size-5" aria-hidden /></span>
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
                  'max-w-[88%] whitespace-pre-line rounded-2xl px-3 py-2 text-sm',
                  turn.role === 'user' ? 'bg-primary text-primary-ink' : turn.failed ? 'bg-wrong-tint text-wrong' : 'bg-surface-2 text-ink',
                )}>
                  {turn.content}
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

          <form
            className="flex items-end gap-2 border-t border-line p-3"
            onSubmit={(e) => { e.preventDefault(); void send(draft); }}
          >
            <textarea
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(draft); } }}
              rows={1}
              maxLength={400}
              placeholder={t('askPanel.placeholder')}
              aria-label={t('askPanel.placeholder')}
              className="max-h-28 min-h-11 flex-1 resize-none rounded-2xl border border-line bg-paper px-3 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-primary"
            />
            <button type="submit" disabled={busy || !draft.trim()} aria-label={t('askPanel.send')} className="grid size-11 place-items-center rounded-full bg-primary text-primary-ink disabled:opacity-40 cursor-pointer">
              <Send className="size-5" aria-hidden />
            </button>
          </form>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
