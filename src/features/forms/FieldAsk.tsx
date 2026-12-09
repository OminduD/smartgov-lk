import * as React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Loader2, MessageCircle, Send, X } from 'lucide-react';
import type { FormField, FormMap } from '@/src/data/forms/schema';
import { civicApi } from '@/src/lib/api/civicApi';
import { useI18n } from '@/src/lib/i18n';
import { cn } from '@/src/lib/utils';

type Turn = { q: string; a?: string; error?: string; followUps?: string[] };

/**
 * Grammarly-style helper: a small bubble button next to a box's guide that opens an anchored popover.
 * One grounded Gemini call per question (cached server-side), about this box only.
 */
export function FieldAsk({ map, field, answers, image, className }: {
  map: FormMap;
  field: FormField;
  answers?: Record<string, string>;
  /** Optional base64 JPEG crop of the user's own copy of this box. */
  image?: string;
  className?: string;
}) {
  const { t, language, tc } = useI18n();
  const reduce = useReducedMotion();
  const [open, setOpen] = React.useState(false);
  const [text, setText] = React.useState('');
  const [turns, setTurns] = React.useState<Turn[]>([]);
  const [busy, setBusy] = React.useState(false);
  const root = React.useRef<HTMLDivElement>(null);
  const input = React.useRef<HTMLInputElement>(null);
  const id = React.useId();

  React.useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const onDown = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const ask = async (q: string) => {
    const question = q.trim();
    if (!question || busy) return;
    setText('');
    setBusy(true);
    setTurns((prev) => [...prev, { q: question }]);
    try {
      const res = await civicApi.formAssist({ formId: map.id, fieldId: field.id, question, language, answers, image });
      setTurns((prev) => prev.map((x, i) => (i === prev.length - 1 ? { ...x, a: res.answer, followUps: res.followUps } : x)));
    } catch (e) {
      setTurns((prev) => prev.map((x, i) => (i === prev.length - 1 ? { ...x, error: e instanceof Error ? e.message : String(e) } : x)));
    } finally {
      setBusy(false);
    }
  };

  const starters = [
    t('fieldAsk.whatHere'),
    ...(field.options?.length ? [t('fieldAsk.whichOption')] : []),
    ...(image ? [t('fieldAsk.isMineRight')] : []),
  ];
  const last = turns.at(-1);

  return (
    <div ref={root} className={cn('relative inline-block', className)}>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setOpen((v) => !v); }}
        aria-expanded={open}
        aria-controls={id}
        aria-label={t('fieldAsk.open')}
        title={t('fieldAsk.open')}
        className={cn(
          'inline-flex h-6 cursor-pointer items-center gap-1 rounded-full bg-primary-tint px-2 text-[11px] font-semibold text-primary transition-colors hover:bg-primary/15 focus-visible:outline-2 focus-visible:outline-primary',
          open && 'bg-primary text-white hover:bg-primary'
        )}
      >
        <MessageCircle className="size-3.5" aria-hidden />{t('fieldAsk.short')}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            id={id}
            role="dialog"
            aria-label={t('fieldAsk.title')}
            initial={reduce ? false : { opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? undefined : { opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            onClick={(e) => e.stopPropagation()}
            className="absolute top-full left-0 z-30 mt-2 w-[min(22rem,calc(100vw-2.5rem))] origin-top-left rounded-(--radius-card) bg-surface p-3 text-sm shadow-[0_12px_40px_rgb(0_0_0/0.18)] ring-1 ring-line"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold">{field.number ? `${field.number}. ` : ''}{tc(field.label)}</p>
              <button type="button" onClick={() => setOpen(false)} aria-label={t('fieldAsk.close')} className="grid size-6 cursor-pointer place-items-center rounded-full text-ink-soft hover:bg-surface-2">
                <X className="size-4" aria-hidden />
              </button>
            </div>

            <div className="mt-2 max-h-64 space-y-3 overflow-y-auto" aria-live="polite">
              {turns.map((turn, i) => (
                <div key={i} className="space-y-1.5">
                  <p className="ml-auto w-fit max-w-[85%] rounded-xl rounded-br-sm bg-primary px-3 py-1.5 text-white">{turn.q}</p>
                  {turn.a && <p className="w-fit max-w-[92%] rounded-xl rounded-bl-sm bg-surface-2 px-3 py-1.5">{turn.a}</p>}
                  {turn.error && <p className="rounded-lg bg-wrong-tint px-3 py-1.5 text-wrong">{turn.error}</p>}
                  {!turn.a && !turn.error && <p className="flex items-center gap-2 text-ink-soft"><Loader2 className="size-4 animate-spin" aria-hidden />{t('fieldAsk.thinking')}</p>}
                </div>
              ))}
            </div>

            {!busy && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(turns.length ? last?.followUps ?? [] : starters).map((s) => (
                  <button key={s} type="button" onClick={() => void ask(s)} className="cursor-pointer rounded-full bg-primary-tint px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/15">{s}</button>
                ))}
              </div>
            )}

            <form className="mt-2 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); void ask(text); }}>
              <input
                ref={input}
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={400}
                placeholder={t('fieldAsk.placeholder')}
                aria-label={t('fieldAsk.placeholder')}
                className="h-9 min-w-0 flex-1 rounded-(--radius-control) bg-surface-2 px-3 outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
              <button type="submit" disabled={busy || !text.trim()} aria-label={t('fieldAsk.send')} className="grid size-9 cursor-pointer place-items-center rounded-(--radius-control) bg-primary text-white disabled:opacity-40">
                {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
              </button>
            </form>
            <p className="mt-1.5 text-[11px] text-ink-soft">{t('fieldAsk.note')}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
