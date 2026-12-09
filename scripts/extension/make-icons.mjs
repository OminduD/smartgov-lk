// Draws the CivicReady extension icons: a #7A243B rounded square with a white check mark.
// Run: node scripts/extension/make-icons.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';

const out = resolve(dirname(fileURLToPath(import.meta.url)), '../../extension/icons');
mkdirSync(out, { recursive: true });

for (const size of [16, 32, 48, 128]) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const r = size * 0.22;
  ctx.fillStyle = '#7A243B';
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, r);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2, size * 0.13);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.26, size * 0.53);
  ctx.lineTo(size * 0.43, size * 0.7);
  ctx.lineTo(size * 0.75, size * 0.32);
  ctx.stroke();
  writeFileSync(resolve(out, `icon${size}.png`), canvas.toBuffer('image/png'));
  console.log(`icon${size}.png`);
}
