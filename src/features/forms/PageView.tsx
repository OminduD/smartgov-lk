import * as React from 'react';
import type { Box } from '@/src/types';
import type { FormField, FormMap } from '@/src/data/forms/schema';
import { cn } from '@/src/lib/utils';

const FULL: Box = [0, 0, 1000, 1000];

const pct = (value: number) => `${value / 10}%`;

/** Absolutely positions a child at a 0–1000 box inside a page-sized parent. */
function boxStyle([ymin, xmin, ymax, xmax]: Box): React.CSSProperties {
  return { position: 'absolute', top: pct(ymin), left: pct(xmin), height: pct(ymax - ymin), width: pct(xmax - xmin) };
}

export function padBox([ymin, xmin, ymax, xmax]: Box, pad: number): Box {
  return [Math.max(0, ymin - pad), Math.max(0, xmin - pad), Math.min(1000, ymax + pad), Math.min(1000, xmax + pad)];
}

/** The fictional example, written in a handwriting font — one letter per cell where the form asks for that. */
export function HandwrittenExample({ field, map }: { field: FormField; map: FormMap }) {
  const parts = field.exampleParts ?? (field.example ? [{ box: field.box, text: field.example }] : []);
  return (
    <>
      {parts.map((part, i) => {
        const [, xmin, , xmax] = part.box;
        const width = xmax - xmin;
        const rows = field.exampleParts ? 1 : field.rows ?? 1;
        const pitch = map.cellPitch;
        const boxed = !field.freeText && pitch;
        let lines: string[];
        if (boxed) {
          const perRow = Math.max(1, Math.round(width / pitch));
          const chars = [...part.text];
          lines = Array.from({ length: rows }, (_, r) => chars.slice(r * perRow, (r + 1) * perRow).join('')).filter(Boolean);
        } else lines = [part.text];
        // Free text must fit the box: no taller than the row, no larger than handwriting on paper (~2% of the
        // page height), and narrow enough for the longest line (wrapping onto a second line in tall boxes).
        const boxH = Math.max(1, part.box[2] - part.box[0]);
        const longest = Math.max(1, ...lines.map((l) => l.length));
        const twoLines = !boxed && rows === 1 && (boxH * 0.68) >= 40 && longest > 12;
        const widthFit = (92 / (longest * 0.62)) * (twoLines ? 2 : 1);
        const textSize = `min(${68 / rows}cqh, ${(2000 / boxH).toFixed(1)}cqh, ${widthFit.toFixed(1)}cqw)`;
        return (
          <div key={i} aria-hidden style={boxStyle(part.box)} className="container-size pointer-events-none font-hand text-[#1d3fbf] dark:text-[#1d3fbf]">
            {lines.map((line, r) => (
              <div key={r} className="flex items-center" style={{ height: `${100 / rows}%`, fontSize: field.kind === 'checkbox' ? `min(80cqh, ${(2000 / boxH).toFixed(1)}cqh, 80cqw)` : field.kind === 'signature' ? `min(38cqh, ${(2400 / boxH).toFixed(1)}cqh)` : boxed ? `${68 / rows}cqh` : textSize }}>
                {boxed ? (
                  [...line].map((ch, c) => (
                    <span key={c} className="inline-block text-center leading-none" style={{ width: `${(pitch / width) * 100}%` }}>{ch === ' ' ? ' ' : ch}</span>
                  ))
                ) : (
                  <span className={cn('w-full leading-[1.05]', field.kind === 'checkbox' ? 'text-center' : field.kind === 'signature' ? 'pl-[10%] -rotate-3 italic' : 'pl-[4%]')}>{line}</span>
                )}
              </div>
            ))}
          </div>
        );
      })}
    </>
  );
}

export interface Highlight {
  field: FormField;
  active?: boolean;
  tone?: 'guide' | 'wrong';
}

/**
 * One form page (or a crop of it, via `frame`) with numbered highlight boxes and the optional example layer.
 * All overlays use page coordinates, so the same code serves the full page and every crop.
 */
export function PageView({
  map,
  pageIndex,
  image,
  frame = FULL,
  highlights = [],
  examples = [],
  debug,
  onBoxClick,
  className,
  label,
  numbers = true,
  marks = [],
}: {
  map: FormMap;
  pageIndex: number;
  image: string | undefined;
  frame?: Box;
  highlights?: Highlight[];
  examples?: FormField[];
  debug?: boolean;
  onBoxClick?: (field: FormField) => void;
  className?: string;
  label?: string;
  numbers?: boolean;
  /** Extra plain outlines (e.g. the option cage being explained). */
  marks?: Box[];
}) {
  const page = map.pages.find((p) => p.index === pageIndex) ?? map.pages[0];
  const [fy0, fx0, fy1, fx1] = frame;
  const fw = (fx1 - fx0) / 1000;
  const fh = (fy1 - fy0) / 1000;
  return (
    <div
      role={label ? 'img' : undefined}
      aria-label={label}
      className={cn('relative w-full overflow-hidden bg-white', className)}
      style={{ aspectRatio: `${fw * page.widthPt} / ${fh * page.heightPt}` }}
    >
      <div
        className="absolute"
        style={{ width: `${100 / fw}%`, height: `${100 / fh}%`, left: `${(-fx0 / (fx1 - fx0)) * 100}%`, top: `${(-fy0 / (fy1 - fy0)) * 100}%` }}
      >
        {image ? <img src={image} alt="" className="absolute inset-0 size-full select-none" draggable={false} /> : <div className="absolute inset-0 animate-pulse bg-surface-2" />}
        {highlights.map(({ field, active, tone = 'guide' }) => {
          const Tag = onBoxClick ? 'button' : 'div';
          return (
            <Tag
              key={field.id}
              type={onBoxClick ? 'button' : undefined}
              data-field-id={field.id}
              onClick={onBoxClick ? () => onBoxClick(field) : undefined}
              aria-label={onBoxClick ? `${field.number ?? ''} ${field.label}` : undefined}
              style={boxStyle(field.box)}
              className={cn(
                'rounded-[2px] transition-[background-color,box-shadow]',
                tone === 'wrong' ? 'bg-wrong/15 ring-2 ring-wrong' : 'bg-highlight ring-1 ring-highlight-solid',
                active && 'animate-civic-pulse bg-highlight-solid/50 ring-2 ring-primary',
                onBoxClick && 'cursor-pointer hover:bg-highlight-solid/45 focus-visible:outline-2 focus-visible:outline-primary'
              )}
            >
              {numbers && field.number && (
                <span className="absolute top-1/2 right-full mr-0.5 grid min-w-5 -translate-y-1/2 place-items-center rounded-full bg-ink px-1 text-[10px] font-bold leading-5 text-paper shadow-soft">
                  {field.number}
                </span>
              )}
              {debug && <span className="absolute top-full left-0 z-10 whitespace-nowrap bg-wrong px-1 text-[9px] font-mono text-white">{field.id}</span>}
            </Tag>
          );
        })}
        {marks.map((box, i) => (
          <div key={`mark-${i}`} aria-hidden style={boxStyle(box)} className="animate-civic-pulse rounded-[2px] bg-primary/15 ring-2 ring-primary" />
        ))}
        {examples.map((field) => <HandwrittenExample key={field.id} field={field} map={map} />)}
      </div>
    </div>
  );
}
