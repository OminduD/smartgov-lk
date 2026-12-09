import * as React from 'react';
import { Check, ChevronDown, MessagesSquare, Search } from 'lucide-react';
import { findService, supportedServices } from '@/src/data/services/registry';
import { filterServices } from '@/src/lib/services/search';
import { serviceName } from '@/src/lib/services/display';
import { useI18n } from '@/src/lib/i18n';
import { cn } from '@/src/lib/utils';

/** The first six services: shown first. Every other service is one search away. */
const QUICK = supportedServices.slice(0, 6);

/**
 * What the chat is about: General, or one service (passport, NIC…). Civic AI tailors its answers to it.
 * It is also set automatically from a picture the person sends, or from their question.
 * One button ("Chat about: General ▾") that opens a short list with search.
 */
export function ChatTypePicker({ value, onChange, disabled }: { value?: string; onChange: (serviceId: string | undefined) => void; disabled?: boolean }) {
  const { t, language } = useI18n();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const rootRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const current = value ? findService(value)?.service : undefined;
  const list = query.trim() ? filterServices(supportedServices, query).slice(0, 10) : QUICK;

  React.useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onDown = (e: MouseEvent) => { if (!rootRef.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const pick = (id: string | undefined) => { onChange(id); setOpen(false); setQuery(''); };
  const row = (selected: boolean) => cn('flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-2 cursor-pointer', selected && 'font-semibold text-primary');

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="inline-flex h-9 max-w-full items-center gap-1.5 rounded-full bg-primary-tint px-3.5 text-sm text-primary ring-1 ring-primary/20 hover:bg-primary/15 disabled:opacity-50 cursor-pointer"
      >
        <MessagesSquare className="size-4 shrink-0" aria-hidden />
        <span className="shrink-0">{t('chatType.label')}:</span>
        <span className="truncate font-semibold">{current ? serviceName(current, language) : t('chatType.general')}</span>
        <ChevronDown className={cn('size-4 shrink-0 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>

      {open && (
        <div className="absolute top-full left-0 z-30 mt-1 w-[min(22rem,calc(100vw-2rem))] rounded-2xl bg-surface p-2 shadow-[0_16px_40px_-16px_rgb(0_0_0/0.35)] ring-1 ring-line">
          <div className="flex items-center gap-2 rounded-xl bg-paper px-3 ring-1 ring-line focus-within:ring-2 focus-within:ring-primary">
            <Search className="size-4 text-ink-soft" aria-hidden />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && list[0]) pick(list[0].id); }}
              placeholder={t('chatType.search')}
              aria-label={t('chatType.search')}
              className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
          </div>
          <ul role="listbox" aria-label={t('chatType.label')} className="mt-1 max-h-72 overflow-y-auto">
            {!query.trim() && (
              <li>
                <button type="button" role="option" aria-selected={!value} onClick={() => pick(undefined)} className={row(!value)}>
                  <span>{t('chatType.general')}</span>{!value && <Check className="size-4" aria-hidden />}
                </button>
              </li>
            )}
            {list.map((s) => (
              <li key={s.id}>
                <button type="button" role="option" aria-selected={value === s.id} onClick={() => pick(s.id)} className={row(value === s.id)}>
                  <span>{serviceName(s, language)}</span>{value === s.id && <Check className="size-4" aria-hidden />}
                </button>
              </li>
            ))}
            {!list.length && <li className="px-3 py-2 text-sm text-ink-soft">{t('chatType.none')}</li>}
            {!query.trim() && <li className="px-3 pt-2 pb-1 text-xs text-ink-soft">{t('chatType.moreHint')}</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
