import { cn } from '@/src/lib/utils';

/** Circular readiness meter. `value` null renders "–" (not yet checked). */
export function ProgressRing({
  value,
  size = 56,
  stroke = 6,
  label,
  className,
}: {
  value: number | null;
  size?: number;
  stroke?: number;
  label: string;
  className?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = value === null ? 0 : Math.max(0, Math.min(100, value));
  const tone = value === null ? 'text-ink-soft' : pct >= 100 ? 'text-ok' : pct >= 50 ? 'text-primary' : 'text-warn';
  return (
    <div
      role="img"
      aria-label={value === null ? `${label}: –` : `${label}: ${Math.round(pct)}%`}
      className={cn('relative inline-grid shrink-0 place-items-center', className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-surface-2" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (pct / 100) * c}
          className={cn('stroke-current transition-[stroke-dashoffset] duration-500', tone)}
        />
      </svg>
      <span className="absolute text-xs font-bold tabular-nums text-ink">{value === null ? '–' : `${Math.round(pct)}%`}</span>
    </div>
  );
}
