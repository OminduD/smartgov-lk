import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { findService } from '@/src/data/services/registry';
import { useI18n } from '@/src/lib/i18n';
import { serviceName } from '@/src/lib/services/display';
import { usePacks } from './PacksContext';
import { packProgress } from './status';
import { cn } from '@/src/lib/utils';

/** "Continue where you left off" for the most recently updated pack. */
export function ResumeCard({ className }: { className?: string }) {
  const { packs } = usePacks();
  const { t, language } = useI18n();
  const pack = packs[0];
  const service = pack ? findService(pack.serviceId)?.service : undefined;
  if (!pack || !service) return null;
  const { done, total } = packProgress(pack, service);
  return (
    <Link
      to={`/helper/${service.id}`}
      className={cn('flex items-center justify-between gap-3 rounded-(--radius-card) bg-surface px-4 py-3.5 shadow-soft transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary', className)}
    >
      <span className="min-w-0">
        <span className="block text-xs font-semibold uppercase tracking-wide text-ink-soft">{t('home.resume')}</span>
        <span className="mt-0.5 block truncate font-semibold">{serviceName(service, language)} · {done}/{total} ✓</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink-soft" aria-hidden />
    </Link>
  );
}
