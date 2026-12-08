import { useI18n } from '@/src/lib/i18n';
import type { GovernmentService, ServiceRequirement } from '@/src/types';

/** "Add it" tab — Photo / PDF / Camera / Extension tiles arrive in Phase 5. */
export function AddDocument(_props: { service: GovernmentService; requirement: ServiceRequirement }) {
  const { t } = useI18n();
  return <p className="rounded-(--radius-card) bg-surface p-5 text-sm text-ink-soft shadow-soft">{t('doc.addComingSoon')}</p>;
}
