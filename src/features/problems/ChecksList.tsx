import { motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { useI18n } from '@/src/lib/i18n';
import { cn } from '@/src/lib/utils';
import type { DocumentCheck } from '@/src/types';

const style = {
  ok: { Icon: CheckCircle2, row: 'bg-ok-tint/60', icon: 'text-ok', label: 'Passed' },
  warn: { Icon: AlertTriangle, row: 'bg-warn-tint', icon: 'text-warn', label: 'Worth checking' },
  wrong: { Icon: XCircle, row: 'bg-wrong-tint', icon: 'text-wrong', label: 'Must fix' },
} as const;

/** "What we checked": every check on a document, line by line — green passed, yellow to look at, red to fix. */
export function ChecksList({ checks, className }: { checks: DocumentCheck[]; className?: string }) {
  const { t, tf } = useI18n();
  const reduce = useReducedMotion();
  if (!checks.length) return null;
  const order = { wrong: 0, warn: 1, ok: 2 } as const;
  const sorted = [...checks].sort((a, b) => order[a.status] - order[b.status]);
  const count = (s: DocumentCheck['status']) => checks.filter((c) => c.status === s).length;
  return (
    <section className={cn('rounded-(--radius-card) bg-surface p-4 shadow-soft sm:p-5', className)} aria-labelledby="checks-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="checks-heading" className="font-semibold">{t('checks.heading')}</h2>
        <p className="text-xs text-ink-soft">{tf('checks.summary', { ok: count('ok'), warn: count('warn'), wrong: count('wrong') })}</p>
      </div>
      <ul className="mt-3 space-y-1.5">
        {sorted.map((check, i) => {
          const { Icon, row, icon, label } = style[check.status];
          return (
            <motion.li
              key={check.id}
              initial={reduce ? false : { opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: reduce ? 0 : Math.min(i, 14) * 0.035 }}
              className={cn('flex items-start gap-2.5 rounded-lg px-3 py-2 text-sm', row)}
            >
              <Icon className={cn('mt-0.5 size-4 shrink-0', icon)} aria-label={label} />
              <span>{check.label}</span>
            </motion.li>
          );
        })}
      </ul>
    </section>
  );
}
