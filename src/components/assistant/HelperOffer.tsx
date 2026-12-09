import { Link } from 'react-router-dom';
import { ArrowRight, Globe, ListChecks } from 'lucide-react';
import { findService } from '@/src/data/services/registry';
import { onlineGuideFor } from '@/src/data/online';
import { serviceName } from '@/src/lib/services/display';
import { useI18n } from '@/src/lib/i18n';
import { cn } from '@/src/lib/utils';

/**
 * Offers the step-by-step helper for the service a Civic AI answer is about.
 * `card` (top of the answer): the service, what the helper gives, and its buttons.
 * `button` (end of the answer): one large "Start the step-by-step helper" button.
 */
export function HelperOffer({ serviceId, variant }: { serviceId?: string; variant: 'card' | 'button' }) {
  const { t, tf, language } = useI18n();
  const service = serviceId ? findService(serviceId)?.service : undefined;
  if (!service) return null;
  const online = onlineGuideFor(service.id);
  const name = serviceName(service, language);

  if (variant === 'button') {
    return (
      <div className={cn('flex flex-col gap-2 sm:flex-row')}>
        <Link
          to={`/helper/${service.id}`}
          className="flex min-h-14 flex-1 items-center justify-between gap-3 rounded-2xl bg-primary px-5 py-3 text-primary-ink shadow-soft hover:brightness-110"
        >
          <span className="flex items-center gap-3">
            <ListChecks className="size-6 shrink-0" aria-hidden />
            <span>
              <span className="block text-base font-semibold">{t('shot.startHelper')}</span>
              <span className="block text-xs opacity-90">{name}</span>
            </span>
          </span>
          <ArrowRight className="size-5 shrink-0" aria-hidden />
        </Link>
        {online && (
          <Link to={`/helper/${service.id}/online`} className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-surface px-5 py-3 text-sm font-semibold text-primary ring-1 ring-primary/20 hover:bg-surface-2">
            <Globe className="size-5" aria-hidden />{t('shot.openLive')}
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-primary-tint p-3">
      <p className="flex items-center gap-2 font-semibold text-primary"><ListChecks className="size-4" aria-hidden />{name}</p>
      <p className="mt-0.5 text-xs text-ink-soft">{tf('shot.helperFor', { service: name })}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Link to={`/helper/${service.id}`} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-ink hover:brightness-110">
          {t('shot.openHelper')}<ArrowRight className="size-3.5" aria-hidden />
        </Link>
        {online && (
          <Link to={`/helper/${service.id}/online`} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-surface px-3.5 text-xs font-semibold text-primary ring-1 ring-primary/20 hover:bg-surface-2">
            <Globe className="size-3.5" aria-hidden />{t('shot.openLive')}
          </Link>
        )}
      </div>
    </div>
  );
}
