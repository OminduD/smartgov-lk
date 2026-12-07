import { Info } from 'lucide-react';
import { cn } from '@/src/lib/utils';

export function UnofficialNotice({
  title = 'Unofficial Preparation & Demonstration Environment',
  description = 'CivicReady provides unofficial preparation guidance. Use fictional files only. The responsible government department determines authenticity, eligibility and approval.',
  className,
}: {
  title?: string;
  description?: string;
  className?: string;
}) {
  return (
    <div
      role="note"
      className={cn(
        'flex items-start gap-3 rounded-xl bg-brand-50 px-4 py-3 text-sm text-neutral-800 dark:bg-brand-950/45 dark:text-neutral-200',
        className
      )}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-700 dark:text-brand-400" aria-hidden="true" />
      <div className="space-y-0.5">
        <p className="font-medium text-neutral-900 dark:text-neutral-100">{title}</p>
        <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">{description}</p>
      </div>
    </div>
  );
}
