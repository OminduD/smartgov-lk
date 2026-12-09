import * as React from 'react';
import { Download, X } from 'lucide-react';
import { useI18n } from '@/src/lib/i18n';

type Shown = { src: string; alt: string; download?: string };

/** Opens a picture full size, on top of the page, with a close (X) button. */
export function openImage(src: string, alt = '', download?: string) {
  window.dispatchEvent(new CustomEvent<Shown>('civicready:view-image', { detail: { src, alt, download } }));
}

/** Mounted once (in the Shell): shows pictures opened with `openImage`. Escape or the X closes it. */
export function ImageViewer() {
  const { t } = useI18n();
  const [shown, setShown] = React.useState<Shown | null>(null);
  const closeRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    const onOpen = (e: Event) => setShown((e as CustomEvent<Shown>).detail);
    window.addEventListener('civicready:view-image', onOpen);
    return () => window.removeEventListener('civicready:view-image', onOpen);
  }, []);

  React.useEffect(() => {
    if (!shown) return;
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setShown(null); } };
    window.addEventListener('keydown', onKey, true);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey, true); document.body.style.overflow = overflow; previous?.focus?.(); };
  }, [shown]);

  if (!shown) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label={shown.alt || t('viewer.title')} className="fixed inset-0 z-[100] flex flex-col bg-black/85 no-print" onClick={() => setShown(null)}>
      <div className="flex items-center justify-end gap-2 p-3">
        {shown.download && (
          <a href={shown.src} download={shown.download} onClick={(e) => e.stopPropagation()} className="inline-flex h-10 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-semibold text-white hover:bg-white/25">
            <Download className="size-4" aria-hidden />{t('shot.download')}
          </a>
        )}
        <button ref={closeRef} type="button" onClick={() => setShown(null)} aria-label={t('viewer.close')} className="grid size-11 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer">
          <X className="size-6" aria-hidden />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-4 pt-0">
        <img src={shown.src} alt={shown.alt} onClick={(e) => e.stopPropagation()} className="max-h-full max-w-full rounded-lg bg-white object-contain shadow-2xl" />
      </div>
    </div>
  );
}
