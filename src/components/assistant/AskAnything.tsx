import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useI18n } from '@/src/lib/i18n';
import { assistantUrl, type AskDetail } from '@/src/lib/assistant';

/**
 * Floating "Ask Civic AI" button. It opens the full Civic AI page (chat, voice and Live mode).
 * Any screen can open it with `window.dispatchEvent(new CustomEvent('civicready:ask', { detail }))`.
 */
export function AskAnything() {
  const { t } = useI18n();
  const navigate = useNavigate();

  React.useEffect(() => {
    const onAsk = (e: Event) => navigate(assistantUrl((e as CustomEvent<AskDetail | undefined>).detail ?? {}));
    window.addEventListener('civicready:ask', onAsk);
    return () => window.removeEventListener('civicready:ask', onAsk);
  }, [navigate]);

  return (
    <button
      type="button"
      onClick={() => navigate('/assistant')}
      aria-label={t('shell.askAnything')}
      className="fixed right-4 bottom-4 z-40 inline-flex h-14 items-center gap-2 rounded-full bg-primary px-4 font-semibold text-primary-ink shadow-[0_12px_28px_-10px_var(--color-brand-700)] transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:right-6 sm:bottom-6 sm:px-5 no-print cursor-pointer"
    >
      <Sparkles className="size-6" aria-hidden />
      <span className="hidden sm:inline">{t('shell.askAnything')}</span>
    </button>
  );
}
