import { AlertTriangle, CheckCircle2, Clock, FileQuestion, XCircle } from 'lucide-react';
import { useI18n } from '@/src/lib/i18n';
import { cn } from '@/src/lib/utils';
import type { ChecklistStatus, ConsistencyStatus, ReadinessStatus } from '@/src/types';

type AnyStatus = ChecklistStatus | ConsistencyStatus | ReadinessStatus;

export function StatusIndicator({
  status,
  className,
}: {
  status: AnyStatus;
  className?: string;
}) {
  const { t } = useI18n();

  const labelMap: Record<AnyStatus, string> = {
    not_uploaded: t('status.not_uploaded'),
    pending_review: t('status.pending_review'),
    requirement_satisfied: t('status.requirement_satisfied'),
    missing_information: t('status.missing_information'),
    unclear_document: t('status.unclear_document'),
    requires_correction: t('status.requires_correction'),
    manual_review_required: t('status.manual_review_required'),
    ready_for_preparation: t('status.ready_for_preparation'),
    partially_ready: t('status.partially_ready'),
    action_required: t('status.action_required'),
    confirmed_match: t('status.confirmed_match'),
    potential_mismatch: t('status.potential_mismatch'),
    uncertain_extraction: t('status.uncertain_extraction'),
  };

  let colorClass = 'text-neutral-600 dark:text-neutral-400';
  let Icon = Clock;

  if (status === 'requirement_satisfied' || status === 'ready_for_preparation' || status === 'confirmed_match') {
    colorClass = 'text-emerald-700 dark:text-emerald-400';
    Icon = CheckCircle2;
  } else if (
    status === 'partially_ready' ||
    status === 'manual_review_required' ||
    status === 'unclear_document' ||
    status === 'missing_information' ||
    status === 'uncertain_extraction'
  ) {
    colorClass = 'text-amber-700 dark:text-amber-400';
    Icon = AlertTriangle;
  } else if (
    status === 'action_required' ||
    status === 'requires_correction' ||
    status === 'potential_mismatch'
  ) {
    colorClass = 'text-red-700 dark:text-red-400';
    Icon = XCircle;
  } else if (status === 'not_uploaded') {
    colorClass = 'text-neutral-500 dark:text-neutral-400';
    Icon = FileQuestion;
  }

  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium', colorClass, className)}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{labelMap[status]}</span>
    </span>
  );
}
