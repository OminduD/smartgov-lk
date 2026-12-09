import si from '@/src/data/i18n/content.si.json';
import ta from '@/src/data/i18n/content.ta.json';
import { contentKey } from './key';

const reviewed: Record<string, Record<string, string>> = { si, ta };

/** Reviewed translation of a content string, or the English text. Synchronous; for server-built messages. */
export function staticContent(text: string, language: string): string {
  return reviewed[language]?.[contentKey(text)] ?? text;
}
