import * as React from 'react';
import { Check, MessagesSquare, Search, X } from 'lucide-react';
import { findService, supportedServices } from '@/src/data/services/registry';
import { filterServices } from '@/src/lib/services/search';
import { serviceName } from '@/src/lib/services/display';
import { useI18n } from '@/src/lib/i18n';
import { cn } from '@/src/lib/utils';

/** The first six services: shown as quick choices. Every other service is one search away. */
const QUICK = supportedServices.slice(0, 6);

/**
 * What the chat is about: General, or one service (passport, NIC…). Civic AI tailors its answers to it.
 * It is also set automatically from a picture the person sends, or from their question.
 */
export function ChatTypePicker({ value, onChange, disabled }: { value?: string; onChange: (serviceId: string | undefined) => void; disabled?: boolean }) {
  const { t, language } = useI18n();
  const [searching, setSearching] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const inputRef = React.useRef<HTMLInputElement>(null);
  const current = value ? findService(value)?.service : undefined;
  const results = query.trim() ? filterServices(supportedServices, query).slice(0, 8) : supportedServices.slice(6, 14);

  React.useEffect(() => { if (searching) inputRef.current?.focus(); }, [searching]);

  const chip = (selected: boolean) => cn(
    'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ring-1 transition-colors cursor-pointer disabled:opacity-50',
    selected ? 'bg-primary text-primary-ink ring-primary' : 'bg-surface text-ink ring-line hover:bg-surface-2',
  );
  const pick = (id: string | undefined) => { onChange(id); setSearching(false); setQuery(''); };

  return (
    <div className="relative">
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1" role="radiogroup" aria-label={t('chatType.label')}>
        <span className="mr-1 shrink-0 text-xs font-semibold text-ink-soft">{t('chatType.label')}</span>
        <button type="button" role="radio" aria-checked={!value} disabled={disabled} onClick={() => pick(undefined)} className={chip(!value)}>
          <MessagesSquare className="size-3.5" aria-hidden />{t('chatType.general')}
        </button>
        {QUICK.map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={value === s.id} disabled={disabled} onClick={() => pick(s.id)} className={chip(value === s.id)}>
            {value === s.id && <Check className="size-3.5" aria-hidden />}{serviceName(s, language)}
          </button>
        ))}
        {current && !QUICK.some((s) => s.id === current.id) && (
          <button type="button" role="radio" aria-checked disabled={disabled} className={chip(true)}>
            <Check className="size-3.5" aria-hidden />{serviceName(current, language)}
          </button>
        )}
        <button type="button" disabled={disabled} onClick={() => setSearching((v) => !v)} aria-expanded={searching} className={chip(false)}>
          <Search className="size-3.5" aria-hidden />{t('chatType.more')}
        </button>
      </div>

      {searching && (
        <div className="absolute inset-x-0 top-full z-20 mt-1 rounded-2xl bg-surface p-2 shadow-[0_16px_40px_-16px_rgb(0_0_0/0.35)] ring-1 ring-line">
          <div className="flex items-center gap-2 rounded-xl bg-paper px-3 ring-1 ring-line focus-within:ring-2 focus-within:ring-primary">
            <Search className="size-4 text-ink-soft" aria-hidden />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') setSearching(false); if (e.key === 'Enter' && results[0]) pick(results[0].id); }}
              placeholder={t('chatType.search')}
              aria-label={t('chatType.search')}
              className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
            <button type="button" onClick={() => setSearching(false)} aria-label={t('viewer.close')} className="grid size-7 place-items-center rounded-full text-ink-soft hover:bg-surface-2 cursor-pointer"><X className="size-4" aria-hidden /></button>
          </div>
          <ul className="mt-1 max-h-64 overflow-y-auto">
            {results.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => pick(s.id)} className={cn('flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-2 cursor-pointer', value === s.id && 'text-primary')}>
                  <span>{serviceName(s, language)}</span>{value === s.id && <Check className="size-4" aria-hidden />}
                </button>
              </li>
            ))}
            {!results.length && <li className="px-3 py-2 text-sm text-ink-soft">{t('chatType.none')}</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
