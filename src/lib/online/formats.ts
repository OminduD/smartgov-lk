import type { OnlineField } from '@/src/data/online/schema';

/** On-device format checks for the practice screen (same rules as the extension). Returns a problem key or null. */
export function checkFormat(format: OnlineField['format'], raw: string): string | null {
  const v = raw.trim();
  if (!v || !format) return null;
  switch (format) {
    case 'nic': return /^(\d{9}[VvXx]|\d{12})$/.test(v) ? null : 'nic';
    case 'phone': return /^(0\d{9}|\+94\d{9})$/.test(v) ? null : 'phone';
    case 'email': return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? null : 'email';
    case 'postal': return /^\d{5}$/.test(v) ? null : 'postal';
    case 'index': return /^\d{6,8}$/.test(v) ? null : 'index';
    case 'date': {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v) ?? /^(\d{2})[/.-](\d{2})[/.-](\d{4})$/.exec(v);
      if (!m) return 'date';
      const [y, mo, d] = m[1].length === 4 ? [+m[1], +m[2], +m[3]] : [+m[3], +m[2], +m[1]];
      const date = new Date(Date.UTC(y, mo - 1, d));
      return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d ? null : 'date';
    }
  }
  return null;
}
