// Review helper: draws a form map's field boxes (and ids) over the rendered pages.
// usage: node scripts/forms/overlay.mjs <map.json> <outDir> [widthPx=1000]
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { renderPdfPages } from './render-pdf.mjs';

const [mapFile, outDir, width = '1000'] = process.argv.slice(2);
const map = JSON.parse(readFileSync(mapFile, 'utf8'));
mkdirSync(outDir, { recursive: true });
const pages = await renderPdfPages(join('public', map.file), Number(width));
for (const page of pages) {
  const img = await loadImage(page.jpeg);
  const canvas = createCanvas(img.width, img.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const px = ([ymin, xmin, ymax, xmax]) => [xmin / 1000 * img.width, ymin / 1000 * img.height, (xmax - xmin) / 1000 * img.width, (ymax - ymin) / 1000 * img.height];
  for (const s of map.sections.filter((x) => x.page === page.index)) {
    ctx.strokeStyle = 'rgba(30,94,255,0.8)'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
    ctx.strokeRect(...px(s.box)); ctx.setLineDash([]);
  }
  for (const f of map.fields.filter((x) => x.page === page.index)) {
    const [x, y, w, h] = px(f.box);
    ctx.fillStyle = 'rgba(255,216,77,0.35)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#d4a400'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = '#c62828'; ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`${f.number ?? ''} ${f.id}`, x + 2, y - 3 < 10 ? y + 12 : y - 3);
  }
  const out = join(outDir, `${map.id}-overlay-p${page.index + 1}.jpg`);
  writeFileSync(out, canvas.toBuffer('image/jpeg', 80));
  console.log(out);
}
