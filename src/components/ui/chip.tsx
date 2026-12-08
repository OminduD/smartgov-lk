import * as React from 'react';
import { cn } from '@/src/lib/utils';

export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  icon?: React.ReactNode;
}

/** Small rounded pill used for quick picks and "Did you mean…" suggestions. */
export const Chip = React.forwardRef<HTMLButtonElement, ChipProps>(
  ({ className, selected, icon, children, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      aria-pressed={selected}
      className={cn(
        'inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer',
        selected ? 'bg-primary text-primary-ink' : 'bg-surface text-ink shadow-soft hover:bg-surface-2',
        className
      )}
      {...props}
    >
      {icon}
      <span className="truncate">{children}</span>
    </button>
  )
);
Chip.displayName = 'Chip';
