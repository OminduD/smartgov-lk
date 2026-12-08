import { AlertTriangle, XCircle } from 'lucide-react';
import { requirementTitle } from '@/src/lib/problems/text';
import { useI18n } from '@/src/lib/i18n';
import type { Pack } from '@/src/features/packs/types';
import type { Problem } from '@/src/types';
import { cn } from '@/src/lib/utils';
import { ProblemCrop } from './ProblemCrop';

/** One problem: icon + title, the affected documents, crops (side by side for a mismatch) and one sentence. */
export function ProblemCard({ problem, pack, className }: { problem: Problem; pack: Pack | undefined; className?: string }) {
  const { t, language } = useI18n();
  const wrong = problem.severity === 'wrong';
  const Icon = wrong ? XCircle : AlertTriangle;
  const crops = problem.boxes.length
    ? problem.boxes.map((b) => ({ requirementId: b.documentId, box: b.box }))
    : problem.kind === 'missing_document' ? [] : problem.requirementIds.map((id) => ({ requirementId: id, box: undefined }));
  return (
    <article className={cn('p-4 sm:p-5', problem.status === 'acknowledged' && 'opacity-60', className)}>
      <header className="flex items-start gap-3">
        <Icon className={cn('mt-0.5 size-5 shrink-0', wrong ? 'text-wrong' : 'text-warn')} aria-label={wrong ? 'Problem' : 'Warning'} />
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-snug">{problem.title}</h3>
          <p className="mt-0.5 text-xs text-ink-soft">{problem.requirementIds.map((id) => requirementTitle(id, language)).join(' · ')}</p>
        </div>
        {problem.status === 'acknowledged' && <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold text-ink-soft">{t('check.acknowledged')}</span>}
      </header>
      {crops.length > 0 && (
        <div className={cn('mt-3 grid items-start gap-3', crops.length > 1 ? 'grid-cols-2' : 'grid-cols-1 sm:max-w-md')}>
          {crops.map((c, i) => (
            <ProblemCrop key={`${c.requirementId}-${i}`} pack={pack} requirementId={c.requirementId} box={c.box} label={requirementTitle(c.requirementId, language)} />
          ))}
        </div>
      )}
      <p className="mt-3 text-sm">{problem.explanation}</p>
    </article>
  );
}
