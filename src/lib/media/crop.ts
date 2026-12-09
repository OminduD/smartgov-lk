import type { Box } from '@/src/types';

/**
 * Pixel rectangle for a 0–1000 box on a `width`×`height` image, padded by `padPct` percent of the
 * image on each side, plus the output size capped at `maxSide` on the longest side. Pure (tested).
 */
export function cropRect(width: number, height: number, [ymin, xmin, ymax, xmax]: Box, padPct = 2, maxSide = 900) {
  const padX = (padPct / 100) * width;
  const padY = (padPct / 100) * height;
  const sx = Math.max(0, Math.floor((xmin / 1000) * width - padX));
  const sy = Math.max(0, Math.floor((ymin / 1000) * height - padY));
  const ex = Math.min(width, Math.ceil((xmax / 1000) * width + padX));
  const ey = Math.min(height, Math.ceil((ymax / 1000) * height + padY));
  const sw = Math.max(1, ex - sx);
  const sh = Math.max(1, ey - sy);
  const scale = Math.min(1, maxSide / Math.max(sw, sh));
  return { sx, sy, sw, sh, dw: Math.max(1, Math.round(sw * scale)), dh: Math.max(1, Math.round(sh * scale)) };
}

/** The same box expressed relative to a crop made by `cropRect` (for drawing the red outline on the crop). */
export function boxWithinCrop(width: number, height: number, box: Box, rect: ReturnType<typeof cropRect>): Box {
  const [ymin, xmin, ymax, xmax] = box;
  const toY = (v: number) => Math.max(0, Math.min(1000, (((v / 1000) * height - rect.sy) / rect.sh) * 1000));
  const toX = (v: number) => Math.max(0, Math.min(1000, (((v / 1000) * width - rect.sx) / rect.sw) * 1000));
  return [toY(ymin), toX(xmin), toY(ymax), toX(xmax)];
}

const bitmapCache = new WeakMap<Blob, Promise<ImageBitmap>>();
function bitmapOf(blob: Blob) {
  let pending = bitmapCache.get(blob);
  if (!pending) {
    pending = createImageBitmap(blob);
    bitmapCache.set(blob, pending);
  }
  return pending;
}

/** Cuts a box out of the user's own stored image, in the browser. Returns a JPEG data URL (≤ 900 px). */
export async function cropBox(blob: Blob, box: Box, padPct = 2): Promise<{ url: string; inner: Box }> {
  const bitmap = await bitmapOf(blob);
  const rect = cropRect(bitmap.width, bitmap.height, box, padPct);
  const canvas = document.createElement('canvas');
  canvas.width = rect.dw;
  canvas.height = rect.dh;
  canvas.getContext('2d')!.drawImage(bitmap, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, rect.dw, rect.dh);
  return { url: canvas.toDataURL('image/jpeg', 0.85), inner: boxWithinCrop(bitmap.width, bitmap.height, box, rect) };
}
