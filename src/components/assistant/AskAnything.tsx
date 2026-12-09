import * as React from 'react';
import { matchPath, useLocation, useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useI18n } from '@/src/lib/i18n';
import { assistantUrl, type AskDetail } from '@/src/lib/assistant';
import { imageFromTransfer } from '@/src/lib/media/filledSample';
import { AskPanel, type PanelContext } from './AskPanel';

/** The helper the person is in, if any: Civic AI then answers about that service and document. */
function useHelperContext(): PanelContext {
  const { pathname } = useLocation();
  const doc = matchPath('/helper/:serviceId/doc/:requirementId', pathname) ?? matchPath('/helper/:serviceId/fix/:requirementId', pathname);
  const any = doc ?? matchPath('/helper/:serviceId/*', pathname) ?? matchPath('/helper/:serviceId', pathname);
  const serviceId = any?.params.serviceId;
  if (!serviceId || serviceId === 'new') return {};
  return { serviceId, requirementId: doc?.params.requirementId };
}

/**
 * Floating "Ask Civic AI" button and the Civic AI side panel, on every page except the full Civic AI page.
 * Pasting a screenshot anywhere (Ctrl+V) opens the panel and asks Civic AI how to fill it.
 * Any screen can ask with `window.dispatchEvent(new CustomEvent('civicready:ask', { detail }))`.
 */
export function AskAnything() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const helper = useHelperContext();
  const onAssistant = pathname.startsWith('/assistant');
  const [open, setOpen] = React.useState(false);
  const [extra, setExtra] = React.useState<Pick<PanelContext, 'formId' | 'formFieldId'>>({});
  const [question, setQuestion] = React.useState<{ text: string; nonce: number }>();
  const [image, setImage] = React.useState<{ file: File; nonce: number }>();

  // The full Civic AI page has its own chat.
  React.useEffect(() => { if (onAssistant) setOpen(false); }, [onAssistant]);

  React.useEffect(() => {
    const onAsk = (e: Event) => {
      const detail = (e as CustomEvent<AskDetail | undefined>).detail ?? {};
      if (onAssistant || detail.live) { navigate(assistantUrl(detail)); return; }
      setExtra({ formId: detail.formId, formFieldId: detail.formFieldId });
      if (detail.question) setQuestion({ text: detail.question, nonce: Date.now() });
      setOpen(true);
    };
    window.addEventListener('civicready:ask', onAsk);
    return () => window.removeEventListener('civicready:ask', onAsk);
  }, [navigate, onAssistant]);

  // A screenshot pasted anywhere on the site goes to Civic AI (the panel's own box handles its own pastes).
  React.useEffect(() => {
    if (onAssistant) return;
    const onPaste = (e: ClipboardEvent) => {
      const file = imageFromTransfer(e.clipboardData);
      if (!file) return;
      e.preventDefault();
      setExtra({});
      setImage({ file, nonce: Date.now() });
      setOpen(true);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [onAssistant]);

  if (onAssistant) return null;
  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => { setExtra({}); setOpen(true); }}
          aria-label={t('shell.askAnything')}
          aria-expanded={open}
          className="fixed right-4 bottom-4 z-40 inline-flex h-14 items-center gap-2 rounded-full bg-primary px-4 font-semibold text-primary-ink shadow-[0_12px_28px_-10px_var(--color-brand-700)] transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:right-6 sm:bottom-6 sm:px-5 no-print cursor-pointer"
        >
          <Sparkles className="size-6" aria-hidden />
          <span className="hidden sm:inline">{t('shell.askAnything')}</span>
        </button>
      )}
      <AskPanel
        open={open}
        context={{ ...helper, ...extra }}
        initialQuestion={question}
        initialImage={image}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
