// Generates the FICTIONAL demo set in public/demo/ (§10) for one invented person, "A.B. Perera".
// Nothing here is a real document; every file is watermarked SAMPLE.
// usage: node scripts/demo/make-demo.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import { PDFDocument } from 'pdf-lib';
import { renderPdfPages } from '../forms/render-pdf.mjs';

GlobalFonts.registerFromPath('scripts/demo/fonts/Kalam-Regular.ttf', 'Kalam');
const OUT = 'public/demo';
mkdirSync(OUT, { recursive: true });
const INK = '#1d3fbf';
const PRINT = 'Arial, Helvetica, sans-serif';

const person = {
  surname: 'PERERA', otherNames: 'ASHAN BANDARA', fullName: 'ASHAN BANDARA PERERA', nic: '199610312345',
  dob: { d: '12', m: '04', y: '1996' }, place: 'COLOMBO', district: 'COLOMBO', bcNo: '1234',
  address: '12 TEMPLE ROAD MAHARAGAMA', mobile: '0771234567', email: 'AB.PERERA@EXAMPLE.COM', job: 'ENGINEER',
};

function watermark(ctx, w, h, text = 'SAMPLE') {
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-Math.PI / 7);
  ctx.fillStyle = 'rgba(198, 40, 40, 0.13)';
  ctx.font = `bold ${Math.round(w / 5)}px ${PRINT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 0);
  ctx.restore();
}
function paper(w, h, tint = '#fbf8f1') {
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, w, h);
  return { canvas, ctx };
}
function text(ctx, s, x, y, size, { bold = false, color = '#1b1b1b', font = PRINT, align = 'left' } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}
const save = (name, canvas, type = 'image/png') => {
  writeFileSync(`${OUT}/${name}`, canvas.toBuffer(type, 88));
  console.log(`${OUT}/${name}`);
};

// ---------- Birth certificate (fictional layout) ----------
{
  const W = 1240, H = 1660;
  const { canvas, ctx } = paper(W, H);
  ctx.strokeStyle = '#7a6a4f'; ctx.lineWidth = 6; ctx.strokeRect(40, 40, W - 80, H - 80);
  ctx.lineWidth = 2; ctx.strokeRect(56, 56, W - 112, H - 112);
  text(ctx, 'FICTIONAL SAMPLE — NOT A REAL DOCUMENT', W / 2, 120, 26, { bold: true, color: '#c62828', align: 'center' });
  text(ctx, 'CERTIFICATE OF BIRTH', W / 2, 200, 52, { bold: true, align: 'center' });
  text(ctx, 'Demonstration copy for CivicReady', W / 2, 245, 26, { align: 'center', color: '#555' });
  text(ctx, `Registration No. ${person.bcNo}      District: ${person.district}`, 100, 320, 30, { bold: true });
  const rows = [
    ['1. Date and place of birth', `12 April 1996 (1996-04-12), ${person.place}`],
    ['2. Name', person.fullName],
    ['3. Sex', 'Male'],
    ["4. Father's name", 'NIMAL BANDARA PERERA'],
    ["5. Mother's name", 'KAMALA PERERA'],
    ['6. Date of registration', '1996-04-30'],
  ];
  let y = 420;
  for (const [label, value] of rows) {
    ctx.strokeStyle = '#b9ad95'; ctx.lineWidth = 2; ctx.strokeRect(100, y - 50, W - 200, 110);
    text(ctx, label, 120, y - 12, 24, { color: '#555' });
    text(ctx, value, 120, y + 38, 36, { bold: true });
    y += 130;
  }
  text(ctx, 'Signature of Registrar: ______________________   (SAMPLE)', 100, 1300, 26);
  watermark(ctx, W, H);
  save('birth-certificate.png', canvas);
}

// ---------- NIC (fictional card) ----------
{
  const W = 1000, H = 630;
  const { canvas, ctx } = paper(W, H, '#e8f1f7');
  ctx.fillStyle = '#1e5eff'; ctx.fillRect(0, 0, W, 90);
  text(ctx, 'NATIONAL IDENTITY CARD — SAMPLE', 30, 58, 36, { bold: true, color: '#fff' });
  text(ctx, 'Fictional demonstration card. Not valid.', 30, 130, 22, { color: '#c62828', bold: true });
  ctx.fillStyle = '#c9d6e2'; ctx.fillRect(40, 170, 230, 290);
  text(ctx, 'PHOTO', 155, 325, 28, { color: '#7d8b99', align: 'center', bold: true });
  const lines = [['NIC No.', person.nic], ['Name', person.fullName], ['Date of birth', '1996/04/12'], ['Place of birth', person.place], ['Date of issue', '2014/06/02']];
  let y = 200;
  for (const [label, value] of lines) {
    text(ctx, label, 310, y, 22, { color: '#555' });
    text(ctx, value, 310, y + 34, 32, { bold: true });
    y += 82;
  }
  watermark(ctx, W, H);
  save('nic.png', canvas);
}

// ---------- Photo studio acknowledgment ----------
{
  const W = 900, H = 1100;
  const { canvas, ctx } = paper(W, H, '#ffffff');
  text(ctx, 'SAMPLE PHOTO STUDIO', W / 2, 110, 44, { bold: true, align: 'center' });
  text(ctx, 'Digital passport photograph — acknowledgment', W / 2, 160, 26, { align: 'center', color: '#444' });
  text(ctx, 'FICTIONAL SAMPLE', W / 2, 205, 24, { bold: true, color: '#c62828', align: 'center' });
  const lines = [['Reference No.', 'PS-2026-004512'], ['Name', 'A.B. PERERA'], ['Date taken', '2026-12-01'], ['Photo uploaded to', 'Department system (demo)']];
  let y = 320;
  for (const [label, value] of lines) {
    text(ctx, label, 90, y, 26, { color: '#555' });
    text(ctx, value, 90, y + 44, 38, { bold: true });
    y += 130;
  }
  ctx.setLineDash([10, 8]); ctx.strokeStyle = '#999'; ctx.strokeRect(60, 860, W - 120, 160); ctx.setLineDash([]);
  text(ctx, 'Keep this slip and bring it with your application.', W / 2, 950, 24, { align: 'center', color: '#444' });
  watermark(ctx, W, H);
  save('photo-slip.png', canvas);
}

// ---------- K35A filled in with three planted mistakes ----------
const map = JSON.parse(readFileSync('src/data/forms/k35a.json', 'utf8'));
const fieldById = Object.fromEntries(map.fields.map((f) => [f.id, f]));
const PAGE_W = 1400;
const pages = await renderPdfPages('public/forms/k35a.pdf', PAGE_W);

function pxBox(box, page) {
  const [ymin, xmin, ymax, xmax] = box;
  return { x: (xmin / 1000) * page.widthPx, y: (ymin / 1000) * page.heightPx, w: ((xmax - xmin) / 1000) * page.widthPx, h: ((ymax - ymin) / 1000) * page.heightPx };
}
function handCells(ctx, page, box, value, rows = 1) {
  const b = pxBox(box, page);
  const pitch = (map.cellPitch / 1000) * page.widthPx;
  const perRow = Math.max(1, Math.round(b.w / pitch));
  const rowH = b.h / rows;
  ctx.fillStyle = INK;
  ctx.font = `${Math.round(rowH * 0.72)}px Kalam`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  [...value].forEach((ch, i) => {
    const r = Math.floor(i / perRow);
    if (r >= rows) return;
    const c = i % perRow;
    const jitter = ((i * 37) % 5) - 2;
    ctx.fillText(ch, b.x + pitch * (c + 0.5), b.y + rowH * (r + 0.55) + jitter * 0.4);
  });
}
function tick(ctx, page, box) {
  const b = pxBox(box, page);
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(b.x + b.w * 0.2, b.y + b.h * 0.55);
  ctx.lineTo(b.x + b.w * 0.42, b.y + b.h * 0.8);
  ctx.lineTo(b.x + b.w * 0.85, b.y + b.h * 0.2);
  ctx.stroke();
}
function signature(ctx, x, y, w, h) {
  // A scribbled "A.B.Perera" as a pen path, inside (or across) the given rectangle.
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  const n = 70;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const px = x + t * w;
    const py = y + h * (0.55 + 0.32 * Math.sin(t * Math.PI * 7) * Math.cos(t * 2.3) - 0.15 * t);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.font = `${Math.round(h * 0.42)}px Kalam`;
  ctx.fillStyle = INK; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('A.B.Perera', x + w * 0.08, y + h * 0.3);
}
const part = (id, i) => fieldById[id].exampleParts[i].box;

async function filledPage(page, { mistakes }) {
  const img = await loadImage(page.jpeg);
  const canvas = createCanvas(img.width, img.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  if (page.index === 0) {
    tick(ctx, page, part('type-of-service', 0));
    tick(ctx, page, part('travel-document-type', 0));
    handCells(ctx, page, fieldById['nic-number'].box, person.nic);
    // Planted mistake 3: surname not in block capitals.
    handCells(ctx, page, fieldById.surname.box, mistakes ? 'Perera' : person.surname, 2);
    handCells(ctx, page, fieldById['other-names'].box, person.otherNames, 2);
    handCells(ctx, page, fieldById['permanent-address'].box, person.address, 2);
    handCells(ctx, page, fieldById.district.box, person.district);
    // Planted mistake 1: day and month swapped (1996-12-04 instead of 1996-04-12).
    handCells(ctx, page, part('date-of-birth', 0), mistakes ? '04' : person.dob.d);
    handCells(ctx, page, part('date-of-birth', 1), mistakes ? '12' : person.dob.m);
    handCells(ctx, page, part('date-of-birth', 2), person.dob.y);
    handCells(ctx, page, part('birth-certificate', 0), person.bcNo);
    handCells(ctx, page, part('birth-certificate', 1), person.district);
    handCells(ctx, page, fieldById['place-of-birth'].box, person.place);
    tick(ctx, page, part('sex', 0));
    handCells(ctx, page, fieldById.profession.box, person.job);
    tick(ctx, page, part('dual-citizenship', 0));
    handCells(ctx, page, fieldById.mobile.box, person.mobile);
    handCells(ctx, page, fieldById.email.box, person.email);
  } else {
    const left = pxBox(fieldById['signature-left'].box, page);
    const right = pxBox(fieldById['signature-right'].box, page);
    // Planted mistake 2: the first signature runs across the cage border.
    if (mistakes) signature(ctx, left.x + left.w * 0.3, left.y + left.h * 0.45, left.w * 0.95, left.h * 0.8);
    else signature(ctx, left.x + left.w * 0.12, left.y + left.h * 0.2, left.w * 0.7, left.h * 0.55);
    signature(ctx, right.x + right.w * 0.12, right.y + right.h * 0.2, right.w * 0.7, right.h * 0.55);
    const date = pxBox(fieldById['declaration-date'].box, page);
    ctx.font = `${Math.round(date.h * 0.6)}px Kalam`; ctx.fillStyle = INK; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillText('08/12/2026', date.x + 12, date.y + date.h * 0.45);
    const decl = pxBox(fieldById['declaration-signature'].box, page);
    signature(ctx, decl.x + decl.w * 0.15, decl.y + 2, decl.w * 0.6, decl.h * 0.85);
  }
  ctx.font = `bold 22px ${PRINT}`; ctx.fillStyle = 'rgba(198,40,40,0.85)'; ctx.textAlign = 'left';
  ctx.fillText('FICTIONAL SAMPLE — filled for the CivicReady demo', 30, 30);
  return canvas;
}

const withMistakes = await Promise.all(pages.map((p) => filledPage(p, { mistakes: true })));
const corrected = await Promise.all(pages.map((p) => filledPage(p, { mistakes: false })));
{
  const pdf = await PDFDocument.create();
  for (const [i, canvas] of withMistakes.entries()) {
    const jpg = await pdf.embedJpg(canvas.toBuffer('image/jpeg', 88));
    const page = pdf.addPage([pages[i].widthPt, pages[i].heightPt]);
    page.drawImage(jpg, { x: 0, y: 0, width: pages[i].widthPt, height: pages[i].heightPt });
  }
  pdf.setTitle('Fictional K35A sample with planted mistakes');
  writeFileSync(`${OUT}/k35a-filled-with-mistakes.pdf`, await pdf.save());
  console.log(`${OUT}/k35a-filled-with-mistakes.pdf`);
}

// Patch photos: close-ups of only the corrected part, as a phone would capture them.
function patch(name, canvas, page, box, padPx = 40) {
  const b = pxBox(box, page);
  const sx = Math.max(0, b.x - padPx), sy = Math.max(0, b.y - padPx);
  const sw = Math.min(canvas.width - sx, b.w + padPx * 2), sh = Math.min(canvas.height - sy, b.h + padPx * 2);
  const out = createCanvas(Math.round(sw), Math.round(sh));
  const ctx = out.getContext('2d');
  ctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
  save(name, out, 'image/png');
}
patch('k35a-dob-fixed.png', corrected[0], pages[0], fieldById['date-of-birth'].box);
patch('signature-fixed.png', corrected[1], pages[1], fieldById['signature-left'].box);
patch('surname-fixed.png', corrected[0], pages[0], fieldById.surname.box);

// ---------- Reply letter ----------
{
  const W = 1240, H = 1660;
  const { canvas, ctx } = paper(W, H, '#ffffff');
  text(ctx, 'FICTIONAL SAMPLE LETTER — NOT FROM A REAL OFFICE', W / 2, 90, 24, { bold: true, color: '#c62828', align: 'center' });
  text(ctx, 'Passport Office (Demonstration)', 100, 180, 40, { bold: true });
  text(ctx, 'Ref: DEMO/PP/2026/0457          Date: 2026-12-15', 100, 240, 26, { color: '#444' });
  text(ctx, 'To: A.B. Perera, 12 Temple Road, Maharagama', 100, 320, 28);
  text(ctx, 'Subject: Your passport application — documents required', 100, 400, 30, { bold: true });
  const body = [
    'We have received your application on Form K35A. Before we can continue,',
    'please resubmit the application together with a certified copy of your',
    'birth certificate issued by the Registrar General’s Department.',
    '',
    'Please bring these documents to the office on or before 2027-01-15.',
    'If we do not receive them by this date, your file will be kept pending.',
  ];
  body.forEach((line, i) => text(ctx, line, 100, 480 + i * 46, 28));
  text(ctx, 'Signed: ____________________   (Sample officer)', 100, 900, 28);
  watermark(ctx, W, H);
  save('reply-letter.png', canvas);
}
