import React, { useMemo } from 'react';
import { Check } from 'lucide-react';
import {
  parseMarkdown,
  stripEmojis,
  type MarkdownBlock,
  type MarkdownInline,
  type TableAlignment,
} from '@/src/lib/markdown/parseMarkdown';
import { cn } from '@/src/lib/utils';

export interface MarkdownPreviewProps {
  content: string;
  className?: string;
  showCursor?: boolean;
  cursorClassName?: string;
}

const HEADING_CLASSES: Record<1 | 2 | 3 | 4 | 5 | 6, string> = {
  1: 'mt-3.5 first:mt-0 mb-2 font-display text-base font-semibold text-neutral-950 first:border-b first:border-neutral-900/10 first:pb-2 dark:text-white dark:first:border-white/10',
  2: 'mt-3 first:mt-0 mb-2 font-display text-[15px] font-semibold text-neutral-950 first:border-b first:border-neutral-900/10 first:pb-2 dark:text-white dark:first:border-white/10',
  3: 'mt-2.5 first:mt-0 mb-2 font-display text-[15px] font-semibold text-neutral-950 first:border-b first:border-neutral-900/10 first:pb-1.5 dark:text-white dark:first:border-white/10',
  4: 'mt-2.5 first:mt-0 mb-1.5 font-display text-sm font-semibold text-neutral-900 dark:text-neutral-100',
  5: 'mt-2 first:mt-0 mb-1 font-display text-xs font-semibold uppercase tracking-wide text-neutral-800 dark:text-neutral-200',
  6: 'mt-2 first:mt-0 mb-1 font-display text-xs font-semibold uppercase tracking-wide text-neutral-700 dark:text-neutral-300',
};

function plainInlineText(inlines: MarkdownInline[]): string {
  return inlines
    .map((node) => {
      if (node.type === 'text' || node.type === 'code') return node.value;
      if (node.type === 'break') return ' ';
      return plainInlineText(node.children);
    })
    .join('')
    .trim();
}

function alignmentClass(align: TableAlignment | undefined): string {
  if (align === 'center') return 'text-center';
  if (align === 'right') return 'text-right';
  return 'text-left';
}

function StreamingCursor({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 animate-pulse bg-neutral-900 motion-reduce:animate-none dark:bg-neutral-100',
        className
      )}
    />
  );
}

function renderInlines(inlines: MarkdownInline[], keyPrefix = 'in'): React.ReactNode[] {
  return inlines.map((node, index) => {
    const key = `${keyPrefix}-${index}`;
    switch (node.type) {
      case 'text':
        return <React.Fragment key={key}>{node.value}</React.Fragment>;
      case 'break':
        return <br key={key} />;
      case 'code':
        return (
          <code
            key={key}
            className="rounded-md bg-black/8 px-1.5 py-0.5 font-mono text-[0.85em] text-neutral-900 dark:bg-white/10 dark:text-neutral-100"
          >
            {node.value}
          </code>
        );
      case 'strong':
        return (
          <strong key={key} className="font-semibold text-neutral-950 dark:text-white">
            {renderInlines(node.children, key)}
          </strong>
        );
      case 'em':
        return (
          <em key={key} className="italic">
            {renderInlines(node.children, key)}
          </em>
        );
      case 'del':
        return (
          <del key={key} className="line-through opacity-75">
            {renderInlines(node.children, key)}
          </del>
        );
      case 'link': {
        const isExternal = node.href.startsWith('http://') || node.href.startsWith('https://');
        const label = plainInlineText(node.children);
        const citationMatch = label.match(/^\[?(\d+)\]?$/);
        if (citationMatch) {
          return (
            <a
              key={key}
              href={node.href}
              target={isExternal ? '_blank' : undefined}
              rel={isExternal ? 'noopener noreferrer' : undefined}
              aria-label={`Source ${citationMatch[1]}`}
              className="ml-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-white/85 px-1.5 align-baseline text-[10px] font-semibold text-brand-700 no-underline shadow-2xs transition-colors hover:bg-white dark:bg-neutral-700 dark:text-brand-300 dark:hover:bg-neutral-600"
            >
              {citationMatch[1]}
            </a>
          );
        }
        return (
          <a
            key={key}
            href={node.href}
            target={isExternal ? '_blank' : undefined}
            rel={isExternal ? 'noopener noreferrer' : undefined}
            className="font-medium text-brand-700 underline underline-offset-2 transition-colors hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200"
          >
            {renderInlines(node.children, key)}
          </a>
        );
      }
    }
  });
}

function renderBlocks(
  blocks: MarkdownBlock[],
  showCursor: boolean,
  cursorClassName?: string,
  keyPrefix = 'blk'
): React.ReactNode[] {
  return blocks.map((block, index) => {
    const key = `${keyPrefix}-${index}`;
    const isLast = showCursor && index === blocks.length - 1;

    switch (block.type) {
      case 'heading': {
        const Tag = `h${block.level}` as const;
        return (
          <Tag key={key} className={HEADING_CLASSES[block.level]}>
            {renderInlines(block.inlines, key)}
            {isLast ? <StreamingCursor className={cursorClassName} /> : null}
          </Tag>
        );
      }

      case 'paragraph':
        return (
          <p key={key} className="my-2 leading-relaxed first:mt-0 last:mb-0">
            {renderInlines(block.inlines, key)}
            {isLast ? <StreamingCursor className={cursorClassName} /> : null}
          </p>
        );

      case 'hr':
        return (
          <React.Fragment key={key}>
            <hr className="my-3 border-t border-neutral-300/80 dark:border-neutral-700" />
            {isLast ? <StreamingCursor className={cursorClassName} /> : null}
          </React.Fragment>
        );

      case 'blockquote':
        return (
          <blockquote
            key={key}
            className="my-2.5 rounded-r-xl border-l-2 border-brand-700/50 bg-white/55 py-2 pr-3 pl-3 text-xs leading-relaxed text-neutral-700 first:mt-0 last:mb-0 dark:border-brand-400/50 dark:bg-neutral-900/45 dark:text-neutral-300"
          >
            {renderBlocks(block.blocks, isLast, cursorClassName, key)}
          </blockquote>
        );

      case 'code':
        return (
          <div
            key={key}
            className="my-2 overflow-hidden rounded-xl border border-neutral-800/15 bg-neutral-900 text-neutral-100 first:mt-0 last:mb-0 dark:border-neutral-700 dark:bg-neutral-950"
          >
            {block.language && (
              <div className="border-b border-white/10 px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-neutral-400">
                {block.language}
              </div>
            )}
            <pre className="max-w-full overflow-x-auto px-3.5 py-2.5 font-mono text-xs leading-relaxed">
              <code>
                {block.code}
                {isLast ? <StreamingCursor className={cn('bg-neutral-100', cursorClassName)} /> : null}
              </code>
            </pre>
          </div>
        );

      case 'list': {
        const hasTasks = block.items.some((item) => item.checked !== undefined);
        const ListTag = block.ordered ? 'ol' : 'ul';
        return (
          <ListTag
            key={key}
            start={block.ordered && block.start !== 1 ? block.start : undefined}
            className={cn(
              'my-2.5 space-y-2 first:mt-0 last:mb-0',
              hasTasks
                ? 'list-none pl-1'
                : block.ordered
                ? 'list-decimal pl-5 marker:font-semibold marker:text-brand-700 dark:marker:text-brand-300'
                : 'list-disc pl-5 marker:text-brand-700 dark:marker:text-brand-300'
            )}
          >
            {block.items.map((item, itemIdx) => {
              const itemKey = `${key}-item-${itemIdx}`;
              const isLastItem = isLast && itemIdx === block.items.length - 1;
              if (item.checked !== undefined) {
                return (
                  <li key={itemKey} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className={cn(
                        'mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded border',
                        item.checked
                          ? 'border-brand-700 bg-brand-700 text-white dark:border-brand-500 dark:bg-brand-500'
                          : 'border-neutral-400 bg-white/60 dark:border-neutral-600 dark:bg-neutral-900'
                      )}
                    >
                      {item.checked ? <Check className="size-3" strokeWidth={2.5} /> : null}
                    </span>
                    <span className="sr-only">{item.checked ? 'Completed:' : 'Pending:'}</span>
                    <div className="min-w-0 flex-1">
                      {renderBlocks(item.blocks, isLastItem, cursorClassName, itemKey)}
                    </div>
                  </li>
                );
              }

              return (
                <li key={itemKey} className="[&>p]:my-0.5 [&>p:first-child]:mt-0 [&>p:last-child]:mb-0">
                  {renderBlocks(item.blocks, isLastItem, cursorClassName, itemKey)}
                </li>
              );
            })}
          </ListTag>
        );
      }

      case 'table':
        return (
          <div
            key={key}
            className="my-2 max-w-full overflow-x-auto rounded-xl border border-neutral-300/70 bg-white/60 first:mt-0 last:mb-0 dark:border-neutral-700 dark:bg-neutral-900/50"
          >
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-black/5 dark:bg-white/5">
                  {block.headers.map((cell, colIdx) => {
                    const showHeaderCursor =
                      isLast && block.rows.length === 0 && colIdx === block.headers.length - 1;
                    return (
                      <th
                        key={`${key}-h-${colIdx}`}
                        className={cn(
                          'px-3 py-1.5 font-semibold text-neutral-900 dark:text-neutral-100',
                          alignmentClass(block.alignments[colIdx])
                        )}
                      >
                        {renderInlines(cell, `${key}-h-${colIdx}`)}
                        {showHeaderCursor ? <StreamingCursor className={cursorClassName} /> : null}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, rowIdx) => {
                  const isLastRow = isLast && rowIdx === block.rows.length - 1;
                  return (
                    <tr
                      key={`${key}-r-${rowIdx}`}
                      className="border-t border-neutral-300/60 dark:border-neutral-700/70"
                    >
                      {block.headers.map((_, colIdx) => {
                        const cell = row[colIdx] ?? [];
                        const isLastCell = isLastRow && colIdx === block.headers.length - 1;
                        return (
                          <td
                            key={`${key}-r-${rowIdx}-c-${colIdx}`}
                            className={cn(
                              'px-3 py-1.5 align-top text-neutral-800 dark:text-neutral-200',
                              alignmentClass(block.alignments[colIdx])
                            )}
                          >
                            {renderInlines(cell, `${key}-r-${rowIdx}-c-${colIdx}`)}
                            {isLastCell ? <StreamingCursor className={cursorClassName} /> : null}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
    }
  });
}

/** Safely renders AI or user Markdown content as formatted React elements (no raw HTML injection). */
export function MarkdownPreview({
  content,
  className,
  showCursor = false,
  cursorClassName,
}: MarkdownPreviewProps) {
  const blocks = useMemo(() => parseMarkdown(stripEmojis(content)), [content]);

  return (
    <div className={cn('text-sm leading-relaxed [overflow-wrap:anywhere]', className)}>
      {blocks.length > 0 ? (
        renderBlocks(blocks, showCursor, cursorClassName)
      ) : showCursor ? (
        <p className="leading-relaxed">
          <StreamingCursor className={cursorClassName} />
        </p>
      ) : null}
    </div>
  );
}
