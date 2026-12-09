import { Check } from 'lucide-react';
import { cn } from '@/src/lib/utils';

/** Horizontal "Problem 1 of 3" style stepper; collapses to dots + label on narrow screens. */
export function Stepper({
  steps,
  current,
  className,
  label,
}: {
  steps: string[];
  current: number;
  className?: string;
  label?: string;
}) {
  return (
    <nav aria-label={label ?? 'Progress'} className={cn('w-full', className)}>
      <ol className="flex items-center gap-1.5">
        {steps.map((step, i) => {
          const state = i < current ? 'done' : i === current ? 'current' : 'next';
          return (
            <li key={`${i}-${step}`} className="flex min-w-0 flex-1 items-center gap-1.5" aria-current={state === 'current' ? 'step' : undefined}>
              <span
                className={cn(
                  'grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold',
                  state === 'done' && 'bg-ok text-white',
                  state === 'current' && 'bg-primary text-primary-ink',
                  state === 'next' && 'bg-surface-2 text-ink-soft'
                )}
              >
                {state === 'done' ? <Check className="size-4" aria-hidden /> : i + 1}
                <span className="sr-only">{state === 'done' ? ' (done)' : ''}</span>
              </span>
              <span className={cn('hidden min-w-0 truncate text-sm md:block', state === 'current' ? 'font-semibold text-ink' : 'text-ink-soft')}>{step}</span>
              {i < steps.length - 1 && <span className={cn('h-0.5 min-w-3 flex-1 rounded-full', i < current ? 'bg-ok' : 'bg-line')} aria-hidden />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
