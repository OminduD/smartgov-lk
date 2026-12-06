import { Info } from 'lucide-react';
import { cn } from '@/src/lib/utils';

export function UnofficialNotice({
  title = 'Unofficial Preparation & Demonstration Environment',
  description = 'This platform guides document preparation using demonstration data and simulated checks. It is not an official government portal and does not issue legal approvals or verify document authenticity.',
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
        'flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300',
        className
      )}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400" aria-hidden="true" />
      <div className="space-y-0.5">
        <p className="font-medium text-slate-900 dark:text-slate-100">{title}</p>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">{description}</p>
      </div>
    </div>
  );
}
