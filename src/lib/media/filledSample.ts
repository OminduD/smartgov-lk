import type { Box } from '@/src/types';

/** What Civic AI returns for a pasted or uploaded screenshot of a form (`POST /api/assist/screenshot`). */
export interface ScreenshotField {
  n: number;
  label: string;
  /** [ymin, xmin, ymax, xmax] on a 0–1000 scale of the screenshot. */
  box: Box;
  kind: string;
  required: boolean;
  whatToWrite: string;
  example: string;
}
export interface ScreenshotGuide { title: string; summary: string; steps: string[]; fields: ScreenshotField[]; /** The service this form belongs to, when known. */ serviceId?: string }

const MAX_EDGE = 1600;

/** Pasted or picked image → JPEG ≤ 1600 px, the size the server accepts and Gemini reads well. */
export async function screenshotToJpeg(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not read the image.'))), 'image/jpeg', 0.9));
}

/**
 * Draws the person's own screenshot with each box filled in: the fictional example in blue handwriting,
 * and a numbered badge matching the steps list. Runs on the device; returns a PNG.
 */
export async function drawFilledSample(image: Blob, fields: ScreenshotField[]): Promise<Blob> {
  await document.fonts?.load('700 32px Kalam').catch(() => undefined);
  const bitmap = await createImageBitmap(image);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const W = canvas.width;
  const H = canvas.height;
  const badge = Math.max(14, Math.round(Math.min(W, H) * 0.022));

  for (const f of fields) {
    const [ymin, xmin, ymax, xmax] = f.box;
    const x = (xmin / 1000) * W;
    const y = (ymin / 1000) * H;
    const w = ((xmax - xmin) / 1000) * W;
    const h = ((ymax - ymin) / 1000) * H;

    // Box outline so the person sees which area the value goes in.
    ctx.strokeStyle = 'rgba(122,36,59,0.85)';
    ctx.lineWidth = Math.max(1.5, badge * 0.12);
    ctx.setLineDash([badge * 0.35, badge * 0.2]);
    ctx.strokeRect(x, y, w, h);
    ctx.setLineDash([]);

    const text = f.example.trim();
    if (text === '✓') {
      // A tick drawn as strokes, a little larger than the small circle or square, so it reads at a glance.
      const s = Math.max(w, h, badge * 0.9) * 1.2;
      const cx = x + w / 2;
      const cy = y + h / 2;
      ctx.strokeStyle = '#1d3f8f';
      ctx.lineWidth = Math.max(2, s * 0.16);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.4, cy);
      ctx.lineTo(cx - s * 0.1, cy + s * 0.32);
      ctx.lineTo(cx + s * 0.45, cy - s * 0.4);
      ctx.stroke();
    } else if (text) {
      // Fit the text: about 62% of the box height, shrunk until it fits the width.
      let size = Math.max(10, Math.min(h * 0.62, badge * 2.2));
      const pad = Math.min(w * 0.04, size * 0.4);
      ctx.font = `700 ${size}px Kalam, "Segoe Print", cursive`;
      while (size > 9 && ctx.measureText(text).width > w - pad * 2) {
        size -= 1;
        ctx.font = `700 ${size}px Kalam, "Segoe Print", cursive`;
      }
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = '#1d3f8f';
      ctx.textBaseline = 'middle';
      const centered = f.kind === 'checkbox' || text === '✓' || w < size * 2;
      ctx.textAlign = centered ? 'center' : 'left';
      ctx.fillText(text, centered ? x + w / 2 : x + pad, y + h / 2, w - pad * 2);
    }

    // Numbered badge on the top-left corner of the box.
    const bx = Math.max(badge / 2, x - badge * 0.35);
    const by = Math.max(badge / 2, y - badge * 0.35);
    ctx.beginPath();
    ctx.arc(bx, by, badge / 2, 0, Math.PI * 2);
    ctx.fillStyle = '#7A243B';
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `700 ${Math.round(badge * 0.62)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(f.n), bx, by + 0.5);
  }

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not draw the sample.'))), 'image/png'));
}

/** The first image on the clipboard or in a drop, if any. */
export function imageFromTransfer(data: DataTransfer | null): File | undefined {
  if (!data) return undefined;
  for (const item of data.items ?? []) {
    if (item.kind === 'file' && item.type.startsWith('image/')) {
      const file = item.getAsFile();
      if (file) return file;
    }
  }
  return [...(data.files ?? [])].find((f) => f.type.startsWith('image/'));
}
