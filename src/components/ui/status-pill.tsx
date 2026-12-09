import { AlertTriangle, Check, Circle, Loader2, Minus, Paperclip } from 'lucide-react';
import { cn } from '@/src/lib/utils';

export type PillStatus = 'todo' | 'added' | 'checking' | 'ok' | 'wrong' | 'warn' | 'optional';

const styles: Record<PillStatus, { cls: string; Icon: typeof Check }> = {
  todo: { cls: 'bg-surface-2 text-ink-soft', Icon: Circle },
  added: { cls: 'bg-primary-tint text-primary', Icon: Paperclip },
  checking: { cls: 'bg-primary-tint text-primary', Icon: Loader2 },
  ok: { cls: 'bg-ok-tint text-ok', Icon: Check },
  wrong: { cls: 'bg-wrong-tint text-wrong', Icon: AlertTriangle },
  warn: { cls: 'bg-warn-tint text-warn', Icon: AlertTriangle },
  optional: { cls: 'bg-surface-2 text-ink-soft', Icon: Minus },
};

/** Status label that always pairs colour with an icon (never colour alone). */
export function StatusPill({ status, children, className }: { status: PillStatus; children: React.ReactNode; className?: string }) {
  const { cls, Icon } = styles[status];
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold', cls, className)}>
      <Icon aria-hidden className={cn('size-3.5', status === 'checking' && 'animate-spin')} />
      {children}
    </span>
  );
}
