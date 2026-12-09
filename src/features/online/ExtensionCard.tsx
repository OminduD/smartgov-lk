import { Link } from 'react-router-dom';
import { Puzzle } from 'lucide-react';
import { useI18n } from '@/src/lib/i18n';
import { cn } from '@/src/lib/utils';

/** Promotes the browser extension: the same help, on the real portal. */
export function ExtensionCard({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  return (
    <section className={cn('rounded-(--radius-card) bg-primary-tint p-5', compact && 'p-4')}>
      <h2 className="flex items-center gap-2 font-semibold text-primary"><Puzzle className="size-5" aria-hidden />{t('online.extTitle')}</h2>
      <p className="mt-1 text-sm">{t('online.extBody')}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link to="/extension" className="inline-flex h-10 items-center gap-1.5 rounded-(--radius-control) bg-primary px-4 text-sm font-semibold text-primary-ink">{t('online.extGet')}</Link>
        <a href="/demo/online-form.html?demo=1" className="inline-flex h-10 items-center gap-1.5 rounded-(--radius-control) bg-surface px-4 text-sm font-semibold ring-1 ring-line hover:bg-surface-2">{t('online.extTry')}</a>
      </div>
    </section>
  );
}

