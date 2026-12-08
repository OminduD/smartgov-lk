import * as React from 'react';
import { MessageCircleQuestion } from 'lucide-react';
import { useI18n } from '@/src/lib/i18n';
import { Sheet } from '@/src/components/ui/sheet';

/**
 * Floating "Ask anything" button + drawer. Phase 1 placeholder: the chat
 * (RAG + Gemini with progress context) is wired up in Phase 7.
 */
export function AskAnything() {
  const { t } = useI18n();
  const [open, setOpen] = React.useState(false);
  const close = React.useCallback(() => setOpen(false), []);

  // Any screen can open the drawer with `window.dispatchEvent(new CustomEvent('civicready:ask'))`.
  React.useEffect(() => {
    const onAsk = () => setOpen(true);
    window.addEventListener('civicready:ask', onAsk);
    return () => window.removeEventListener('civicready:ask', onAsk);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('shell.askAnything')}
        className="fixed right-4 bottom-4 z-40 inline-flex h-14 items-center gap-2 rounded-full bg-primary px-4 font-semibold text-primary-ink shadow-soft transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:right-6 sm:bottom-6 sm:px-5 no-print cursor-pointer"
      >
        <MessageCircleQuestion className="size-6" aria-hidden />
        <span className="hidden sm:inline">{t('shell.askAnything')}</span>
      </button>
      <Sheet open={open} onClose={close} title={t('shell.askAnything')}>
        <p className="text-sm text-ink-soft">{t('shell.askPlaceholderBody')}</p>
        <label className="mt-4 inline-flex items-center gap-2 text-sm text-ink-soft opacity-60">
          <input type="checkbox" disabled /> {t('shell.liveSoon')}
        </label>
      </Sheet>
    </>
  );
}
