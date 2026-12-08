// Renders PDF pages to JPEG files with pdf.js + @napi-rs/canvas.
// usage: node scripts/forms/render-pdf.mjs <file.pdf> <outDir> [widthPx=1400]
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { createCanvas } from '@napi-rs/canvas';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

export async function renderPdfPages(file, width = 1400) {
  const doc = await getDocument({ data: new Uint8Array(readFileSync(file)), verbosity: 0 }).promise;
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: width / base.width });
    const canvas = createCanvas(Math.round(viewport.width), Math.round(viewport.height));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, canvas, viewport }).promise;
    pages.push({ index: i - 1, widthPt: base.width, heightPt: base.height, jpeg: canvas.toBuffer('image/jpeg', 85), widthPx: canvas.width, heightPx: canvas.height });
  }
  return pages;
}

if (process.argv[1]?.endsWith('render-pdf.mjs')) {
  const [file, outDir, width] = process.argv.slice(2);
  if (file && outDir) {
    mkdirSync(outDir, { recursive: true });
    for (const p of await renderPdfPages(file, Number(width) || 1400)) {
      const out = join(outDir, `${basename(file, '.pdf')}-p${p.index + 1}.jpg`);
      writeFileSync(out, p.jpeg);
      console.log(out, `${p.widthPx}x${p.heightPx}`, `${p.widthPt}x${p.heightPt}pt`);
    }
  }
}
