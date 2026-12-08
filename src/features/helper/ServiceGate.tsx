import { Outlet, useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useI18n } from '@/src/lib/i18n';
import { useServiceReady } from '@/src/lib/services/discovered';

/** Waits for a Civic-AI-built helper to be registered before the helper pages look it up. */
export function ServiceGate() {
  const { serviceId } = useParams();
  const { t } = useI18n();
  const state = useServiceReady(serviceId);
  if (state === 'loading') {
    return (
      <p role="status" className="flex items-center justify-center gap-2 py-20 text-ink-soft">
        <Loader2 className="size-5 animate-spin" aria-hidden />{t('build.opening')}
      </p>
    );
  }
  return <Outlet />;
}
