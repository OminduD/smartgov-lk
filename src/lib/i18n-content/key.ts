/** Stable key for an English content string (FNV-1a 32-bit, base36), used to look up its translation. */
export function contentKey(text: string): string {
  const s = text.trim().replace(/\s+/g, ' ');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${(h >>> 0).toString(36)}${s.length.toString(36)}`;
}
