import { loadPdfJs } from './pdfjs';

export interface NormalizedUpload {
  blob: Blob;
  width: number;
  height: number;
  pageCount: number;
}

const MAX_EDGE = 1600;
const PAGE_WIDTH = 1100;
const PAGE_GAP = 16;
export const MAX_PAGES = 4;

function toJpeg(canvas: HTMLCanvasElement, quality = 0.82): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode the image.'))), 'image/jpeg', quality));
}

function blank(width: number, height: number, fill = '#fff') {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, width, height);
  return { canvas, ctx };
}

export function isPdf(file: Blob & { name?: string }) {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name ?? '');
}

/**
 * Splits one picked file into page images (JPEG): an image is one page (EXIF orientation applied,
 * ≤ 1600 px long edge); a PDF gives up to `MAX_PAGES` pages rendered 1100 px wide.
 */
export async function fileToPages(file: Blob & { name?: string }, limit = MAX_PAGES): Promise<Blob[]> {
  if (!isPdf(file)) {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const { canvas, ctx } = blank(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return [await toJpeg(canvas, 0.88)];
  }
  const pdfjs = await loadPdfJs();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages: Blob[] = [];
  for (let i = 1; i <= Math.min(doc.numPages, limit); i++) {
    const page = await doc.getPage(i);
    const viewport = page.getViewport({ scale: PAGE_WIDTH / page.getViewport({ scale: 1 }).width });
    const { canvas, ctx } = blank(Math.round(viewport.width), Math.round(viewport.height));
    await page.render({ canvasContext: ctx, canvas, viewport }).promise;
    pages.push(await toJpeg(canvas, 0.88));
  }
  return pages;
}

/**
 * One JPEG per document (§5.4): pages are scaled to the same width and stacked with a grey gap, so one
 * Gemini call sees the whole document and every box refers to this single image.
 */
export async function stitchPages(pages: Blob[]): Promise<NormalizedUpload> {
  const bitmaps = await Promise.all(pages.map((p) => createImageBitmap(p)));
  const width = Math.min(PAGE_WIDTH, Math.max(...bitmaps.map((b) => b.width)));
  const heights = bitmaps.map((b) => Math.round((b.height * width) / b.width));
  const full = heights.reduce((a, b) => a + b, 0) + PAGE_GAP * (bitmaps.length - 1);
  const maxHeight = bitmaps.length > 2 ? 4400 : 3200;
  const scale = Math.min(1, maxHeight / full);
  const { canvas, ctx } = blank(Math.round(width * scale), Math.round(full * scale), '#e5e7eb');
  let y = 0;
  bitmaps.forEach((b, i) => {
    ctx.drawImage(b, 0, Math.round(y * scale), canvas.width, Math.round(heights[i] * scale));
    y += heights[i] + PAGE_GAP;
    b.close();
  });
  return { blob: await toJpeg(canvas), width: canvas.width, height: canvas.height, pageCount: pages.length };
}

/** Convenience: one picked file straight to the stored form. */
export async function normalizeUpload(file: Blob & { name?: string }): Promise<NormalizedUpload> {
  return stitchPages(await fileToPages(file));
}
