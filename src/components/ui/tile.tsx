import * as React from 'react';
import { cn } from '@/src/lib/utils';

export interface TileProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: React.ReactNode;
  title: string;
  description?: string;
  selected?: boolean;
}

/** Large selectable card, used for the "Add it" methods (Photo / PDF / Camera / Extension). */
export const Tile = React.forwardRef<HTMLButtonElement, TileProps>(
  ({ icon, title, description, selected, className, type = 'button', disabled, ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      aria-pressed={selected}
      className={cn(
        'group flex min-h-28 w-full flex-col items-start gap-2 rounded-(--radius-card) bg-surface p-4 text-left shadow-soft transition-[box-shadow,transform] duration-150 cursor-pointer',
        'hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        'disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:translate-y-0',
        selected && 'ring-2 ring-primary',
        className
      )}
      {...props}
    >
      <span className="grid size-10 place-items-center rounded-xl bg-primary-tint text-primary">{icon}</span>
      <span className="text-base font-semibold text-ink">{title}</span>
      {description && <span className="text-sm text-ink-soft">{description}</span>}
    </button>
  )
);
Tile.displayName = 'Tile';
