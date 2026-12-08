import type { Box } from '@/src/types';
import type { FormMap } from './schema';

export interface PageTransform { x: { a: number; b: number }; y: { a: number; b: number } }
/** The user's own copy of one page: its image size and how the reference page lines up with it. */
export interface UserPage { width: number; height: number; transform: PageTransform }

const clamp = (v: number) => Math.max(0, Math.min(1000, Math.round(v * 10) / 10));

export function transformBox([ymin, xmin, ymax, xmax]: Box, t: PageTransform): Box {
  return [clamp(t.y.a * ymin + t.y.b), clamp(t.x.a * xmin + t.x.b), clamp(t.y.a * ymax + t.y.b), clamp(t.x.a * xmax + t.x.b)];
}

/**
 * The guide re-laid onto the user's own pages: every box (fields, example parts, option cages, sections)
 * on a replaced page is moved by that page's fitted transform, and the page takes the photo's proportions.
 * Pure (tested).
 */
export function applyUserPages(map: FormMap, pages: Record<number, UserPage> | undefined): FormMap {
  if (!pages || !Object.keys(pages).length) return map;
  const tf = (page: number) => pages[page]?.transform;
  const cellScale = (page: number) => tf(page)?.x.a ?? 1;
  const firstReplaced = Number(Object.keys(pages)[0]);
  return {
    ...map,
    // cellPitch is form-wide; use the first replaced page's horizontal scale (pages of one print share it).
    cellPitch: map.cellPitch && map.cellPitch * cellScale(firstReplaced),
    pages: map.pages.map((p) => (pages[p.index] ? { ...p, widthPt: pages[p.index].width, heightPt: pages[p.index].height } : p)),
    sections: map.sections.map((s) => (tf(s.page) ? { ...s, box: transformBox(s.box, tf(s.page)!) } : s)),
    fields: map.fields.map((f) => {
      const t = tf(f.page);
      if (!t) return f;
      return {
        ...f,
        box: transformBox(f.box, t),
        exampleParts: f.exampleParts?.map((p) => ({ ...p, box: transformBox(p.box, t) })),
        options: f.options?.map((o) => ({ ...o, box: transformBox(o.box, t) })),
      };
    }),
  };
}
