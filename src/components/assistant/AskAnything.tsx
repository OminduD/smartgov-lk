import * as React from 'react';
import { matchPath, useLocation, useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useI18n } from '@/src/lib/i18n';
import { assistantUrl, type AskDetail } from '@/src/lib/assistant';
import { AskPanel, type PanelContext } from './AskPanel';

/** The helper the person is in, if any: there Civic AI opens beside the page instead of replacing it. */
function useHelperContext(): PanelContext | undefined {
  const { pathname } = useLocation();
  const doc = matchPath('/helper/:serviceId/doc/:requirementId', pathname) ?? matchPath('/helper/:serviceId/fix/:requirementId', pathname);
  const any = doc ?? matchPath('/helper/:serviceId/*', pathname) ?? matchPath('/helper/:serviceId', pathname);
  const serviceId = any?.params.serviceId;
  if (!serviceId || serviceId === 'new') return undefined;
  return { serviceId, requirementId: doc?.params.requirementId };
}

/**
 * Floating "Ask Civic AI" button. Inside a helper it opens a side panel so the person keeps their place;
 * elsewhere it opens the full Civic AI page (chat, voice and Live mode).
 * Any screen can ask with `window.dispatchEvent(new CustomEvent('civicready:ask', { detail }))`.
 */
export function AskAnything() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const helper = useHelperContext();
  const [open, setOpen] = React.useState(false);
  const [extra, setExtra] = React.useState<Pick<PanelContext, 'formId' | 'formFieldId'>>({});
  const [question, setQuestion] = React.useState<{ text: string; nonce: number }>();
  const inHelper = Boolean(helper);

  // Leaving the helpers closes the panel.
  React.useEffect(() => { if (!inHelper) setOpen(false); }, [inHelper]);

  React.useEffect(() => {
    const onAsk = (e: Event) => {
      const detail = (e as CustomEvent<AskDetail | undefined>).detail ?? {};
      if (!inHelper || detail.live) { navigate(assistantUrl(detail)); return; }
      setExtra({ formId: detail.formId, formFieldId: detail.formFieldId });
      if (detail.question) setQuestion({ text: detail.question, nonce: Date.now() });
      setOpen(true);
    };
    window.addEventListener('civicready:ask', onAsk);
    return () => window.removeEventListener('civicready:ask', onAsk);
  }, [navigate, inHelper]);

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => (inHelper ? (setExtra({}), setOpen(true)) : navigate('/assistant'))}
          aria-label={t('shell.askAnything')}
          aria-expanded={inHelper ? open : undefined}
          className="fixed right-4 bottom-4 z-40 inline-flex h-14 items-center gap-2 rounded-full bg-primary px-4 font-semibold text-primary-ink shadow-[0_12px_28px_-10px_var(--color-brand-700)] transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:right-6 sm:bottom-6 sm:px-5 no-print cursor-pointer"
        >
          <Sparkles className="size-6" aria-hidden />
          <span className="hidden sm:inline">{t('shell.askAnything')}</span>
        </button>
      )}
      {helper && (
        <AskPanel
          open={open}
          context={{ ...helper, ...extra }}
          initialQuestion={question}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
