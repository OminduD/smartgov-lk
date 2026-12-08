import type { ChatMessage, SupportedLanguage } from '@/src/types';

export type MarkdownInline =
  | { type: 'text'; value: string }
  | { type: 'break' }
  | { type: 'code'; value: string }
  | { type: 'strong'; children: MarkdownInline[] }
  | { type: 'em'; children: MarkdownInline[] }
  | { type: 'del'; children: MarkdownInline[] }
  | { type: 'link'; href: string; children: MarkdownInline[] };

export interface MarkdownListItem {
  checked?: boolean;
  blocks: MarkdownBlock[];
}

export type TableAlignment = 'left' | 'center' | 'right' | null;

export type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; inlines: MarkdownInline[] }
  | { type: 'paragraph'; inlines: MarkdownInline[] }
  | { type: 'code'; language?: string; code: string }
  | { type: 'blockquote'; blocks: MarkdownBlock[] }
  | { type: 'list'; ordered: boolean; start: number; items: MarkdownListItem[] }
  | { type: 'table'; alignments: TableAlignment[]; headers: MarkdownInline[][]; rows: MarkdownInline[][][] }
  | { type: 'hr' };

const HEADING_RE = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const HR_RE = /^\s*(?:([-*_])(?:\s*\1){2,})\s*$/;
const FENCE_OPEN_RE = /^\s*(```|~~~)\s*([a-zA-Z0-9_.+-]*)\s*$/;
const BLOCKQUOTE_RE = /^\s*>\s?(.*)$/;
const UNORDERED_LIST_RE = /^(\s*)([-*+])\s+(.*)$/;
const ORDERED_LIST_RE = /^(\s*)(\d+)\.\s+(.*)$/;
const TASK_PREFIX_RE = /^\[([ xX])\]\s+(.*)$/;
const TABLE_SEPARATOR_RE = /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)*\|?\s*$/;

/**
 * Validates Markdown link targets to prevent javascript:, data:, or vbscript: XSS.
 * Returns null for unsafe or malformed URLs.
 */
export function sanitizeMarkdownUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || /[\u0000-\u001F\u007F]/.test(trimmed)) {
    return null;
  }
  if (trimmed.startsWith('#')) {
    return trimmed;
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:') {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

function isWordChar(ch: string | undefined): boolean {
  return Boolean(ch && /[\p{L}\p{N}]/u.test(ch));
}

function findClosingDelimiter(text: string, from: number, delimiter: string, checkWordBoundary: boolean): number {
  let idx = from;
  while (idx < text.length) {
    if (text[idx] === '\\') {
      idx += 2;
      continue;
    }
    if (text[idx] === '`') {
      const closeTick = text.indexOf('`', idx + 1);
      if (closeTick !== -1) {
        idx = closeTick + 1;
        continue;
      }
    }
    if (text.startsWith(delimiter, idx)) {
      const prev = idx > 0 ? text[idx - 1] : undefined;
      const next = text[idx + delimiter.length];
      const hasContent = idx > from && prev !== undefined && !/\s/.test(prev);
      const boundaryOk = !checkWordBoundary || !isWordChar(next);
      if (hasContent && boundaryOk) {
        return idx;
      }
    }
    idx += 1;
  }
  return -1;
}

function findClosingBracket(text: string, openIndex: number): number {
  let depth = 0;
  let i = openIndex;
  while (i < text.length) {
    if (text[i] === '\\') {
      i += 2;
      continue;
    }
    if (text[i] === '[') depth += 1;
    else if (text[i] === ']') {
      depth -= 1;
      if (depth === 0) return i;
    }
    i += 1;
  }
  return -1;
}

function findClosingParen(text: string, from: number): number {
  let depth = 1;
  let i = from;
  while (i < text.length) {
    if (text[i] === '\\') {
      i += 2;
      continue;
    }
    if (text[i] === '(') depth += 1;
    else if (text[i] === ')') {
      depth -= 1;
      if (depth === 0) return i;
    }
    i += 1;
  }
  return -1;
}

function parseLinkTarget(rawInsideParens: string): string {
  const trimmed = rawInsideParens.trim();
  if (trimmed.startsWith('<')) {
    const endAngle = trimmed.indexOf('>');
    if (endAngle !== -1) return trimmed.slice(1, endAngle);
  }
  const spaceMatch = trimmed.match(/^(\S+)(?:\s+["'(].*["')])?$/);
  return spaceMatch ? spaceMatch[1] : trimmed;
}

/** Parses inline Markdown formatting into a safe AST without HTML injection. */
export function parseInlines(input: string): MarkdownInline[] {
  const nodes: MarkdownInline[] = [];
  let textBuffer = '';
  let i = 0;

  const flushText = () => {
    if (textBuffer) {
      nodes.push({ type: 'text', value: textBuffer });
      textBuffer = '';
    }
  };

  while (i < input.length) {
    const ch = input[i];

    if (ch === '\n') {
      flushText();
      // Trim trailing spaces used for markdown hard line breaks (`  \n`).
      if (nodes.length > 0 && nodes[nodes.length - 1].type === 'text') {
        const last = nodes[nodes.length - 1] as { type: 'text'; value: string };
        last.value = last.value.replace(/ +$/, '');
        if (!last.value) nodes.pop();
      }
      nodes.push({ type: 'break' });
      i += 1;
      continue;
    }

    if (ch === '\\' && i + 1 < input.length && /[\\`*_{}[\]()#+\-.!~|>]/.test(input[i + 1])) {
      textBuffer += input[i + 1];
      i += 2;
      continue;
    }

    if (ch === '`') {
      let tickCount = 1;
      while (input[i + tickCount] === '`') tickCount += 1;
      const fence = '`'.repeat(tickCount);
      const closeIdx = input.indexOf(fence, i + tickCount);
      if (closeIdx !== -1) {
        flushText();
        const rawCode = input.slice(i + tickCount, closeIdx);
        const trimmedCode =
          rawCode.length >= 2 && rawCode.startsWith(' ') && rawCode.endsWith(' ') && rawCode.trim().length > 0
            ? rawCode.slice(1, -1)
            : rawCode;
        nodes.push({ type: 'code', value: trimmedCode });
        i = closeIdx + tickCount;
        continue;
      }
    }

    if (ch === '[') {
      const closeBracket = findClosingBracket(input, i);
      if (closeBracket !== -1 && input[closeBracket + 1] === '(') {
        const closeParen = findClosingParen(input, closeBracket + 2);
        if (closeParen !== -1) {
          const label = input.slice(i + 1, closeBracket);
          const rawTarget = input.slice(closeBracket + 2, closeParen);
          const safeHref = sanitizeMarkdownUrl(parseLinkTarget(rawTarget));
          if (safeHref) {
            flushText();
            nodes.push({
              type: 'link',
              href: safeHref,
              children: parseInlines(label),
            });
            i = closeParen + 1;
            continue;
          }
        }
      }
    }

    if (input.startsWith('***', i) || input.startsWith('___', i)) {
      const delim = input.slice(i, i + 3);
      const isUnderscore = delim[0] === '_';
      const boundaryOk = !isUnderscore || !isWordChar(input[i - 1]);
      if (boundaryOk && input[i + 3] && !/\s/.test(input[i + 3])) {
        const closeIdx = findClosingDelimiter(input, i + 3, delim, isUnderscore);
        if (closeIdx !== -1) {
          flushText();
          nodes.push({
            type: 'strong',
            children: [{ type: 'em', children: parseInlines(input.slice(i + 3, closeIdx)) }],
          });
          i = closeIdx + 3;
          continue;
        }
      }
    }

    if (input.startsWith('**', i) || input.startsWith('__', i)) {
      const delim = input.slice(i, i + 2);
      const isUnderscore = delim[0] === '_';
      const boundaryOk = !isUnderscore || !isWordChar(input[i - 1]);
      if (boundaryOk && input[i + 2] && !/\s/.test(input[i + 2])) {
        const closeIdx = findClosingDelimiter(input, i + 2, delim, isUnderscore);
        if (closeIdx !== -1) {
          flushText();
          nodes.push({
            type: 'strong',
            children: parseInlines(input.slice(i + 2, closeIdx)),
          });
          i = closeIdx + 2;
          continue;
        }
      }
    }

    if (input.startsWith('~~', i) && input[i + 2] && !/\s/.test(input[i + 2])) {
      const closeIdx = findClosingDelimiter(input, i + 2, '~~', false);
      if (closeIdx !== -1) {
        flushText();
        nodes.push({
          type: 'del',
          children: parseInlines(input.slice(i + 2, closeIdx)),
        });
        i = closeIdx + 2;
        continue;
      }
    }

    if ((ch === '*' || ch === '_') && input[i + 1] !== ch) {
      const isUnderscore = ch === '_';
      const boundaryOk = !isUnderscore || !isWordChar(input[i - 1]);
      if (boundaryOk && input[i + 1] && !/\s/.test(input[i + 1])) {
        const closeIdx = findClosingDelimiter(input, i + 1, ch, isUnderscore);
        if (closeIdx !== -1) {
          flushText();
          nodes.push({
            type: 'em',
            children: parseInlines(input.slice(i + 1, closeIdx)),
          });
          i = closeIdx + 1;
          continue;
        }
      }
    }

    textBuffer += ch;
    i += 1;
  }

  flushText();
  return nodes;
}

function splitTableCells(line: string): string[] {
  const trimmed = line.trim();
  const stripped = trimmed.replace(/^\|/, '').replace(/\|$/, '');
  const cells: string[] = [];
  let current = '';
  let inCode = false;

  for (let i = 0; i < stripped.length; i += 1) {
    const ch = stripped[i];
    if (ch === '\\' && i + 1 < stripped.length && stripped[i + 1] === '|') {
      current += '|';
      i += 1;
      continue;
    }
    if (ch === '`') {
      inCode = !inCode;
      current += ch;
      continue;
    }
    if (ch === '|' && !inCode) {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function parseTableAlignments(line: string): TableAlignment[] {
  return splitTableCells(line).map((cell) => {
    const left = cell.startsWith(':');
    const right = cell.endsWith(':');
    if (left && right) return 'center';
    if (right) return 'right';
    if (left) return 'left';
    return null;
  });
}

function isBlockStart(lines: string[], index: number): boolean {
  const line = lines[index];
  if (!line.trim()) return true;
  if (
    HEADING_RE.test(line) ||
    HR_RE.test(line) ||
    FENCE_OPEN_RE.test(line) ||
    BLOCKQUOTE_RE.test(line) ||
    UNORDERED_LIST_RE.test(line) ||
    ORDERED_LIST_RE.test(line)
  ) {
    return true;
  }
  if (
    line.includes('|') &&
    index + 1 < lines.length &&
    TABLE_SEPARATOR_RE.test(lines[index + 1])
  ) {
    return true;
  }
  return false;
}

function parseListBlock(lines: string[], startIndex: number): { block: MarkdownBlock; nextIndex: number } {
  const firstLine = lines[startIndex];
  const unorderedMatch = firstLine.match(UNORDERED_LIST_RE);
  const orderedMatch = firstLine.match(ORDERED_LIST_RE);
  const ordered = Boolean(orderedMatch);
  const baseIndent = (unorderedMatch ?? orderedMatch)![1].length;
  const startNumber = orderedMatch ? Number(orderedMatch[2]) : 1;
  const items: MarkdownListItem[] = [];
  let i = startIndex;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      // Stop the list if a blank line is not followed by another item at this indent level.
      let peek = i + 1;
      while (peek < lines.length && !lines[peek].trim()) peek += 1;
      if (peek >= lines.length) {
        i = peek;
        break;
      }
      const nextMatch = ordered
        ? lines[peek].match(ORDERED_LIST_RE)
        : lines[peek].match(UNORDERED_LIST_RE);
      if (!nextMatch || nextMatch[1].length !== baseIndent) {
        i = peek;
        break;
      }
      i = peek;
      continue;
    }

    const match = ordered ? line.match(ORDERED_LIST_RE) : line.match(UNORDERED_LIST_RE);
    if (!match || match[1].length < baseIndent) {
      break;
    }

    if (match[1].length > baseIndent) {
      // Nested list belonging to the previous item.
      if (items.length > 0) {
        const nested = parseListBlock(lines, i);
        items[items.length - 1].blocks.push(nested.block);
        i = nested.nextIndex;
        continue;
      }
      break;
    }

    let itemText = match[3];
    let checked: boolean | undefined;
    if (!ordered) {
      const taskMatch = itemText.match(TASK_PREFIX_RE);
      if (taskMatch) {
        checked = taskMatch[1].toLowerCase() === 'x';
        itemText = taskMatch[2];
      }
    }

    const itemLines: string[] = [itemText];
    const nestedLines: string[] = [];
    i += 1;

    while (i < lines.length) {
      const cont = lines[i];
      if (!cont.trim()) break;
      const nextSameOrLessUnordered = cont.match(UNORDERED_LIST_RE);
      const nextSameOrLessOrdered = cont.match(ORDERED_LIST_RE);
      const nextListMatch = nextSameOrLessUnordered ?? nextSameOrLessOrdered;

      if (nextListMatch) {
        if (nextListMatch[1].length > baseIndent) {
          nestedLines.push(cont);
          i += 1;
          continue;
        }
        break;
      }
      if (
        HEADING_RE.test(cont) ||
        HR_RE.test(cont) ||
        FENCE_OPEN_RE.test(cont) ||
        BLOCKQUOTE_RE.test(cont)
      ) {
        break;
      }
      if (nestedLines.length > 0) {
        nestedLines.push(cont);
      } else {
        itemLines.push(cont.trim());
      }
      i += 1;
    }

    const blocks: MarkdownBlock[] = [
      { type: 'paragraph', inlines: parseInlines(itemLines.join('\n')) },
    ];
    if (nestedLines.length > 0) {
      blocks.push(...parseMarkdown(nestedLines.join('\n')));
    }

    items.push(checked !== undefined ? { checked, blocks } : { blocks });
  }

  return {
    block: { type: 'list', ordered, start: startNumber, items },
    nextIndex: i,
  };
}

/** Parses Markdown source text into a block/inline AST for safe React rendering. */
export function parseMarkdown(source: string): MarkdownBlock[] {
  const normalized = source.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    const fenceMatch = line.match(FENCE_OPEN_RE);
    if (fenceMatch) {
      const fence = fenceMatch[1];
      const language = fenceMatch[2] || undefined;
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length) {
        if (lines[i].trim() === fence) {
          i += 1;
          break;
        }
        codeLines.push(lines[i]);
        i += 1;
      }
      blocks.push({ type: 'code', language, code: codeLines.join('\n') });
      continue;
    }

    if (HR_RE.test(line)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    const headingMatch = line.match(HEADING_RE);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4 | 5 | 6;
      blocks.push({ type: 'heading', level, inlines: parseInlines(headingMatch[2]) });
      i += 1;
      continue;
    }

    if (BLOCKQUOTE_RE.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length) {
        const match = lines[i].match(BLOCKQUOTE_RE);
        if (!match) break;
        quoteLines.push(match[1]);
        i += 1;
      }
      blocks.push({ type: 'blockquote', blocks: parseMarkdown(quoteLines.join('\n')) });
      continue;
    }

    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      TABLE_SEPARATOR_RE.test(lines[i + 1])
    ) {
      const alignments = parseTableAlignments(lines[i + 1]);
      const headers = splitTableCells(line).map(parseInlines);
      const rows: MarkdownInline[][][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(splitTableCells(lines[i]).map(parseInlines));
        i += 1;
      }
      blocks.push({ type: 'table', alignments, headers, rows });
      continue;
    }

    if (UNORDERED_LIST_RE.test(line) || ORDERED_LIST_RE.test(line)) {
      const { block, nextIndex } = parseListBlock(lines, i);
      blocks.push(block);
      i = nextIndex;
      continue;
    }

    const paragraphLines: string[] = [line];
    i += 1;
    while (i < lines.length && !isBlockStart(lines, i)) {
      paragraphLines.push(lines[i]);
      i += 1;
    }
    blocks.push({
      type: 'paragraph',
      inlines: parseInlines(paragraphLines.join('\n')),
    });
  }

  return blocks;
}

/**
 * Removes emoji and pictograph sequences while preserving Sinhala/Tamil ZWJ ligatures.
 */
export function stripEmojis(text: string): string {
  return text.replace(
    /(?:\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:[\uFE0E\uFE0F]|\u200D\p{Extended_Pictographic})*|[#*0-9]\uFE0F?\u20E3)/gu,
    ''
  );
}

const DEFAULT_REPLY_INTROS: Record<SupportedLanguage, string> = {
  en: 'Here is a clear overview based on official guidance:',
  si: 'නිල මාර්ගෝපදේශ මත පදනම්ව පැහැදිලි විස්තරයක් මෙන්න:',
  ta: 'அதிகாரப்பூர்வ வழிகாட்டுதலின் அடிப்படையில் தெளிவான விவரம் இதோ:',
};

/**
 * Formats an assistant ChatMessage into a cohesive, emoji-free Markdown preview string
 * with a topic heading, friendly intro, structured points, and compact inline citations.
 */
export function formatAssistantReplyMarkdown(msg: ChatMessage): string {
  const sections: string[] = [];
  const rawContent = msg.content ? stripEmojis(msg.content).trim() : '';
  const topic = stripEmojis(msg.topic?.trim() || msg.structuredCard?.title?.trim() || '').trim();

  if (topic && !/^#{1,6}\s/.test(rawContent)) {
    sections.push(`### ${topic}`);
  }

  if (rawContent) {
    sections.push(rawContent);
  } else if (msg.claims?.length) {
    sections.push(DEFAULT_REPLY_INTROS[msg.language] ?? DEFAULT_REPLY_INTROS.en);
  }

  if (msg.claims?.length) {
    const sourceLookup = new Map(
      (msg.sources ?? []).map((src, index) => [src.id, { index: index + 1, url: src.url }])
    );
    const nonEmptyClaims = msg.claims
      .map((claim) => ({
        text: stripEmojis(claim.text).trim(),
        sourceIds: claim.sourceIds,
      }))
      .filter((claim) => claim.text.length > 0);

    const useNumberedList = nonEmptyClaims.length > 1;
    const claimLines = nonEmptyClaims.map((claim, idx) => {
      const citations = claim.sourceIds
        .map((id) => sourceLookup.get(id))
        .filter((item): item is { index: number; url: string } => Boolean(item))
        .map((item) => `[[${item.index}]](${item.url})`)
        .join('');
      const suffix = citations ? ` ${citations}` : '';
      const alreadyStructured = /^(?:#{1,6}\s|[-*+]\s|\d+\.\s|>\s)/.test(claim.text);
      if (alreadyStructured || !useNumberedList) {
        return `${claim.text}${suffix}`;
      }
      return `${idx + 1}. ${claim.text}${suffix}`;
    });

    if (claimLines.length > 0) {
      sections.push(claimLines.join('\n'));
    }
  }

  const closingNote = msg.closingNote ? stripEmojis(msg.closingNote).trim() : '';
  if (closingNote) {
    sections.push(`> ${closingNote}`);
  }

  return sections.join('\n\n');
}

/**
 * Splits Markdown text into word tokens while keeping preceding whitespace and newlines
 * attached so word-by-word streaming preserves headings, lists, and code blocks.
 */
export function tokenizeStreamingWords(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  return trimmed.match(/\s*\S+/g) ?? [];
}

/** Strips Markdown syntax into clean readable prose for text-to-speech playback. */
export function stripMarkdown(text: string): string {
  return stripEmojis(text)
    .replace(/\r\n?/g, '\n')
    .replace(/```[^\n]*\n([\s\S]*?)```/g, '$1')
    .replace(/```[^\n]*\n?/g, '')
    .replace(/^#{1,6}[ \t]+/gm, '')
    .replace(/^[ \t]*>[ \t]?/gm, '')
    .replace(/^[ \t]*[-*+][ \t]+\[[ xX]\][ \t]+/gm, '')
    .replace(/^[ \t]*[-*+][ \t]+/gm, '')
    .replace(/^[ \t]*\d+\.[ \t]+/gm, '')
    .replace(/[ \t]*\[\[\d+\]\]\([^)]+\)/g, '')
    .replace(/[ \t]*\[\d+\]\([^)]+\)/g, '')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/(`{1,3})([^`]+)\1/g, '$2')
    .replace(/(\*\*\*|___)(.+?)\1/g, '$2')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(\*|_)(.+?)\1/g, '$2')
    .replace(/~~(.+?)~~/g, '$1')
    .replace(/^[ \t]*[-*_]{3,}[ \t]*$/gm, '')
    .replace(/^[ \t]*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)*\|?[ \t]*$/gm, '')
    .replace(/\|/g, ' ')
    .replace(/\\([\\`*_{}[\]()#+\-.!~|>])/g, '$1')
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
