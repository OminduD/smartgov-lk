// Generates FICTIONAL, annotated sample images for the "How to prepare" guides into public/samples/.
// Each image is watermarked SAMPLE; numbered markers match the notes in src/data/samples.ts.
// usage: node scripts/demo/make-samples.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';

GlobalFonts.registerFromPath('scripts/demo/fonts/Kalam-Regular.ttf', 'Kalam');
const OUT = 'public/samples';
mkdirSync(OUT, { recursive: true });
const PRINT = 'Arial, Helvetica, sans-serif';
const HAND = 'Kalam';
const INK = '#1d3fbf';
const MARK = '#7A243B';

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
function watermark(ctx, w, h) {
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-Math.PI / 7);
  ctx.fillStyle = 'rgba(198, 40, 40, 0.10)';
  ctx.font = `bold ${Math.round(w / 6)}px ${PRINT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SAMPLE', 0, 0);
  ctx.restore();
}
/** Numbered marker with a dashed ring around the area it points at. */
function mark(ctx, n, x, y, ring) {
  if (ring) {
    ctx.save();
    ctx.setLineDash([12, 8]);
    ctx.strokeStyle = MARK;
    ctx.lineWidth = 4;
    ctx.strokeRect(ring[0], ring[1], ring[2], ring[3]);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(x, y, 26, 0, Math.PI * 2);
  ctx.fillStyle = MARK;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  text(ctx, String(n), x, y + 11, 30, { bold: true, color: '#fff', align: 'center' });
}
function rows(ctx, list, x, y, w, step = 110) {
  for (const [label, value] of list) {
    ctx.strokeStyle = '#b9ad95'; ctx.lineWidth = 2; ctx.strokeRect(x, y - 50, w, step - 20);
    text(ctx, label, x + 18, y - 14, 22, { color: '#555' });
    text(ctx, value, x + 18, y + 30, 32, { bold: true });
    y += step;
  }
  return y;
}
const save = (name, canvas) => {
  writeFileSync(`${OUT}/${name}`, canvas.toBuffer('image/png'));
  console.log(`${OUT}/${name}`);
};

// ---------- Stamped, self-addressed envelope ----------
{
  const W = 1400, H = 800;
  const { canvas, ctx } = paper(W, H, '#efe6d2');
  ctx.fillStyle = '#f7f0df'; ctx.fillRect(40, 40, W - 80, H - 80);
  ctx.strokeStyle = '#cdbf9f'; ctx.lineWidth = 3; ctx.strokeRect(40, 40, W - 80, H - 80);
  // stamp
  ctx.fillStyle = '#fff'; ctx.fillRect(1130, 80, 180, 210);
  ctx.strokeStyle = '#c62828'; ctx.setLineDash([6, 6]); ctx.lineWidth = 3; ctx.strokeRect(1140, 90, 160, 190); ctx.setLineDash([]);
  text(ctx, 'STAMP', 1220, 175, 30, { bold: true, color: '#c62828', align: 'center' });
  text(ctx, 'Rs. ___', 1220, 225, 28, { color: '#c62828', align: 'center' });
  // address in your own handwriting
  const lines = ['A.B. PERERA', '12 TEMPLE ROAD', 'MAHARAGAMA', '10280'];
  lines.forEach((l, i) => text(ctx, l, 520, 400 + i * 70, 50, { font: HAND, color: INK }));
  text(ctx, 'FICTIONAL SAMPLE', 90, 120, 26, { bold: true, color: '#c62828' });
  mark(ctx, 1, 1100, 70, [1120, 70, 200, 230]);
  mark(ctx, 2, 480, 345, [500, 330, 560, 290]);
  mark(ctx, 3, 140, 640, [80, 600, 330, 110]);
  text(ctx, 'Long envelope', 180, 670, 28, { color: '#6b5d43' });
  watermark(ctx, W, H);
  save('envelope.png', canvas);
}

// ---------- Passport-style photograph ----------
{
  const W = 900, H = 1100;
  const { canvas, ctx } = paper(W, H, '#ffffff');
  const px = 220, py = 160, pw = 460, ph = 590;
  ctx.fillStyle = '#f3f4f6'; ctx.fillRect(px, py, pw, ph);
  // head and shoulders silhouette
  ctx.fillStyle = '#8b95a3';
  ctx.beginPath(); ctx.ellipse(px + pw / 2, py + 250, 120, 150, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(px + pw / 2, py + ph + 40, 230, 190, 0, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#333'; ctx.lineWidth = 3; ctx.strokeRect(px, py, pw, ph);
  // head-height guide
  ctx.strokeStyle = MARK; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
  ctx.beginPath(); ctx.moveTo(px - 40, py + 100); ctx.lineTo(px + pw + 40, py + 100); ctx.moveTo(px - 40, py + 400); ctx.lineTo(px + pw + 40, py + 400); ctx.stroke(); ctx.setLineDash([]);
  text(ctx, '35 mm', W / 2, py + ph + 70, 30, { bold: true, align: 'center' });
  text(ctx, '45 mm', px - 70, py + ph / 2, 30, { bold: true, align: 'center' });
  text(ctx, 'FICTIONAL SAMPLE — check the size your office asks for', W / 2, 90, 24, { bold: true, color: '#c62828', align: 'center' });
  mark(ctx, 1, px + pw + 70, py + 30, null);
  mark(ctx, 2, px + pw + 70, py + 250, null);
  mark(ctx, 3, px - 70, py + 60, null);
  text(ctx, 'Plain light background', px + pw + 110, py + 40, 22, { color: '#555' });
  watermark(ctx, W, H);
  save('photo.png', canvas);
}

// ---------- Grama Niladhari certificate (letter) ----------
{
  const W = 1240, H = 1660;
  const { canvas, ctx } = paper(W, H);
  text(ctx, 'FICTIONAL SAMPLE — NOT A REAL DOCUMENT', W / 2, 110, 26, { bold: true, color: '#c62828', align: 'center' });
  text(ctx, 'GRAMA NILADHARI CERTIFICATE', W / 2, 190, 46, { bold: true, align: 'center' });
  text(ctx, 'Residence and character (sample layout)', W / 2, 235, 26, { align: 'center', color: '#555' });
  text(ctx, 'GN Division: 512A Maharagama East      DS Division: Maharagama', 100, 320, 28, { bold: true });
  let y = rows(ctx, [['Name', 'ASHAN BANDARA PERERA'], ['NIC No.', '199610312345'], ['Address', '12 TEMPLE ROAD, MAHARAGAMA'], ['Living here since', '2010'], ['Purpose', 'Passport application']], 100, 430, W - 200, 120);
  text(ctx, 'I certify that the above details are correct to my knowledge.', 100, y + 20, 26);
  // signature + seal
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(760, y + 170); ctx.bezierCurveTo(820, y + 110, 860, y + 210, 930, y + 150); ctx.bezierCurveTo(970, y + 120, 1000, y + 180, 1060, y + 150); ctx.stroke();
  ctx.strokeStyle = '#6a1b9a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(560, y + 170, 95, 0, Math.PI * 2); ctx.stroke();
  text(ctx, 'OFFICIAL', 560, y + 160, 26, { bold: true, color: '#6a1b9a', align: 'center' });
  text(ctx, 'SEAL', 560, y + 195, 26, { bold: true, color: '#6a1b9a', align: 'center' });
  text(ctx, 'Date: 2026-12-01', 100, y + 260, 28, { bold: true });
  mark(ctx, 1, 70, 290, [90, 280, W - 180, 60]);
  mark(ctx, 2, 70, 540, [90, 490, W - 180, 230]);
  mark(ctx, 3, 450, y + 60, [450, y + 60, 640, 230]);
  mark(ctx, 4, 70, y + 250, [90, y + 220, 340, 60]);
  watermark(ctx, W, H);
  save('gn-certificate.png', canvas);
}

// ---------- Bank passbook (first page) ----------
{
  const W = 1300, H = 820;
  const { canvas, ctx } = paper(W, H, '#e9f2ec');
  ctx.fillStyle = '#2e7d5b'; ctx.fillRect(0, 0, W, 110);
  text(ctx, 'SAMPLE BANK — SAVINGS PASSBOOK', 40, 70, 40, { bold: true, color: '#fff' });
  text(ctx, 'FICTIONAL SAMPLE', 40, 160, 24, { bold: true, color: '#c62828' });
  const y = rows(ctx, [['Account holder', 'ASHAN BANDARA PERERA'], ['Account number', '0012 3456 7890'], ['Branch', 'MAHARAGAMA (045)'], ['Account type', 'Individual savings']], 60, 260, W - 120, 120);
  void y;
  mark(ctx, 1, 40, 230, [60, 210, W - 120, 100]);
  mark(ctx, 2, 40, 350, [60, 330, W - 120, 100]);
  mark(ctx, 3, 40, 590, [60, 570, W - 120, 100]);
  watermark(ctx, W, H);
  save('passbook.png', canvas);
}

// ---------- Medical certificate (driving licence style) ----------
{
  const W = 1240, H = 1500;
  const { canvas, ctx } = paper(W, H, '#ffffff');
  text(ctx, 'FICTIONAL SAMPLE — NOT A REAL DOCUMENT', W / 2, 110, 26, { bold: true, color: '#c62828', align: 'center' });
  text(ctx, 'MEDICAL CERTIFICATE', W / 2, 190, 46, { bold: true, align: 'center' });
  text(ctx, 'Fitness to drive (sample layout)', W / 2, 235, 26, { align: 'center', color: '#555' });
  ctx.fillStyle = '#e5e7eb'; ctx.fillRect(W - 300, 280, 200, 250); ctx.strokeStyle = '#333'; ctx.strokeRect(W - 300, 280, 200, 250);
  text(ctx, 'PHOTO', W - 200, 415, 26, { bold: true, color: '#6b7280', align: 'center' });
  let y = rows(ctx, [['Name', 'A.B. PERERA'], ['NIC No.', '199610312345'], ['Eyesight', 'Fit (with glasses)'], ['Hearing', 'Fit'], ['Vehicle classes', 'B1, B']], 100, 340, W - 460, 120);
  ctx.strokeStyle = '#6a1b9a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(320, y + 120, 90, 0, Math.PI * 2); ctx.stroke();
  text(ctx, 'MEDICAL OFFICER', 320, y + 128, 20, { bold: true, color: '#6a1b9a', align: 'center' });
  text(ctx, 'Valid for 6 months from: 2026-12-01', 100, y + 290, 28, { bold: true });
  mark(ctx, 1, W - 320, 270, [W - 300, 280, 200, 250]);
  mark(ctx, 2, 70, 560, [90, 530, W - 480, 220]);
  mark(ctx, 3, 70, y + 280, [90, y + 250, 600, 60]);
  watermark(ctx, W, H);
  save('medical-certificate.png', canvas);
}

// ---------- A/L results sheet ----------
{
  const W = 1240, H = 1200;
  const { canvas, ctx } = paper(W, H, '#ffffff');
  text(ctx, 'FICTIONAL SAMPLE — NOT A REAL DOCUMENT', W / 2, 100, 26, { bold: true, color: '#c62828', align: 'center' });
  text(ctx, 'G.C.E. (A/L) RESULT SHEET', W / 2, 175, 44, { bold: true, align: 'center' });
  let y = rows(ctx, [['Index number', '1234567'], ['Name', 'A.B. PERERA'], ['Stream', 'Physical Science']], 100, 290, W - 200, 110);
  const subjects = [['Combined Mathematics', 'A'], ['Physics', 'B'], ['Chemistry', 'B'], ['Common General Test', '62'], ['Z-score', '1.7342']];
  for (const [s, g] of subjects) {
    text(ctx, s, 130, y, 30); text(ctx, g, W - 160, y, 34, { bold: true, align: 'right' });
    ctx.strokeStyle = '#ddd'; ctx.beginPath(); ctx.moveTo(110, y + 18); ctx.lineTo(W - 110, y + 18); ctx.stroke();
    y += 70;
  }
  mark(ctx, 1, 70, 260, [90, 240, W - 180, 90]);
  mark(ctx, 2, 70, y - 330, [100, y - 380, W - 200, 230]);
  mark(ctx, 3, 70, y - 70, [100, y - 115, W - 200, 70]);
  watermark(ctx, W, H);
  save('al-results.png', canvas);
}

// ---------- Affidavit ----------
{
  const W = 1240, H = 1600;
  const { canvas, ctx } = paper(W, H);
  text(ctx, 'FICTIONAL SAMPLE — NOT A REAL DOCUMENT', W / 2, 110, 26, { bold: true, color: '#c62828', align: 'center' });
  text(ctx, 'AFFIDAVIT', W / 2, 190, 50, { bold: true, align: 'center' });
  const body = [
    'I, ASHAN BANDARA PERERA (NIC 199610312345) of',
    '12 Temple Road, Maharagama, solemnly declare that:',
    '',
    '1. The name "A.B. PERERA" on my school certificate and',
    '   "ASHAN BANDARA PERERA" on my birth certificate',
    '   refer to the same person, namely myself.',
  ];
  body.forEach((l, i) => text(ctx, l, 110, 300 + i * 52, 30));
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(140, 860); ctx.bezierCurveTo(200, 800, 240, 900, 320, 840); ctx.stroke();
  text(ctx, 'Signature of declarant', 120, 910, 24, { color: '#555' });
  ctx.strokeStyle = '#6a1b9a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(900, 900, 100, 0, Math.PI * 2); ctx.stroke();
  text(ctx, 'JUSTICE OF', 900, 890, 22, { bold: true, color: '#6a1b9a', align: 'center' });
  text(ctx, 'THE PEACE', 900, 920, 22, { bold: true, color: '#6a1b9a', align: 'center' });
  text(ctx, 'Sworn before me on 2026-12-01', 700, 1060, 26);
  mark(ctx, 1, 70, 300, [90, 260, W - 180, 110]);
  mark(ctx, 2, 70, 470, [90, 440, W - 180, 150]);
  mark(ctx, 3, 90, 790, [100, 780, 340, 150]);
  mark(ctx, 4, 760, 780, [690, 790, 430, 290]);
  watermark(ctx, W, H);
  save('affidavit.png', canvas);
}

// ---------- Payment receipt ----------
{
  const W = 900, H = 1100;
  const { canvas, ctx } = paper(W, H, '#ffffff');
  text(ctx, 'FICTIONAL SAMPLE', W / 2, 80, 24, { bold: true, color: '#c62828', align: 'center' });
  text(ctx, 'SAMPLE DIVISIONAL SECRETARIAT', W / 2, 150, 34, { bold: true, align: 'center' });
  text(ctx, 'Receipt No. 004512', W / 2, 200, 28, { align: 'center' });
  const y = rows(ctx, [['Received from', 'A.B. PERERA'], ['For', 'Certified copy — birth certificate'], ['Amount', 'Rs. ___ .00']], 70, 330, W - 140, 120);
  ctx.strokeStyle = '#6a1b9a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(650, y + 120, 85, 0, Math.PI * 2); ctx.stroke();
  text(ctx, 'PAID', 650, y + 132, 34, { bold: true, color: '#6a1b9a', align: 'center' });
  text(ctx, 'Date: 2026-12-01', 80, y + 130, 28, { bold: true });
  mark(ctx, 1, 50, 110, [60, 110, W - 120, 110]);
  mark(ctx, 2, 40, 420, [60, 400, W - 120, 220]);
  mark(ctx, 3, 40, y + 60, [60, y + 30, W - 120, 190]);
  watermark(ctx, W, H);
  save('receipt.png', canvas);
}

// ---------- Passport bio-data page ----------
{
  const W = 1300, H = 880;
  const { canvas, ctx } = paper(W, H, '#eef1f6');
  ctx.fillStyle = '#26365c'; ctx.fillRect(0, 0, W, 90);
  text(ctx, 'PASSPORT — SAMPLE (NOT VALID)', 40, 60, 36, { bold: true, color: '#fff' });
  ctx.fillStyle = '#c9d0dc'; ctx.fillRect(50, 140, 270, 340); text(ctx, 'PHOTO', 185, 320, 28, { bold: true, color: '#6b7280', align: 'center' });
  const list = [['Passport No.', 'N0000000'], ['Surname', 'PERERA'], ['Given names', 'ASHAN BANDARA'], ['Date of birth', '12 APR 1996'], ['Date of expiry', '01 DEC 2036']];
  let y = 160;
  for (const [l, v] of list) { text(ctx, l, 370, y, 22, { color: '#555' }); text(ctx, v, 370, y + 38, 34, { bold: true }); y += 92; }
  ctx.fillStyle = '#fff'; ctx.fillRect(40, 720, W - 80, 110);
  text(ctx, 'P<LKAPERERA<<ASHAN<BANDARA<<<<<<<<<<<<<<<<<<<', 60, 765, 30, { font: 'Courier New, monospace' });
  text(ctx, 'N0000000<0LKA9604127M3612015<<<<<<<<<<<<<<<<', 60, 810, 30, { font: 'Courier New, monospace' });
  mark(ctx, 1, 350, 140, [360, 130, 420, 70]);
  mark(ctx, 2, 350, 230, [360, 215, 560, 260]);
  mark(ctx, 3, 350, 510, [360, 500, 420, 75]);
  watermark(ctx, W, H);
  save('passport.png', canvas);
}

// ---------- Driving licence ----------
{
  const W = 1000, H = 630;
  const { canvas, ctx } = paper(W, H, '#fdf3e4');
  ctx.fillStyle = '#b45309'; ctx.fillRect(0, 0, W, 80);
  text(ctx, 'DRIVING LICENCE — SAMPLE', 30, 54, 34, { bold: true, color: '#fff' });
  ctx.fillStyle = '#e5d7c2'; ctx.fillRect(40, 120, 220, 270); text(ctx, 'PHOTO', 150, 265, 26, { bold: true, color: '#8a7a63', align: 'center' });
  const list = [['Licence No.', 'B0000000'], ['Name', 'A.B. PERERA'], ['Classes', 'A1  B1  B'], ['Expires', '2034-06-02']];
  let y = 140;
  for (const [l, v] of list) { text(ctx, l, 300, y, 20, { color: '#555' }); text(ctx, v, 300, y + 32, 30, { bold: true }); y += 78; }
  mark(ctx, 1, 280, 125, [290, 115, 420, 130]);
  mark(ctx, 2, 280, 290, [290, 275, 420, 60]);
  mark(ctx, 3, 280, 370, [290, 355, 420, 60]);
  text(ctx, 'Fictional card. Not valid.', 40, 450, 22, { bold: true, color: '#c62828' });
  watermark(ctx, W, H);
  save('driving-licence.png', canvas);
}

// ---------- Police complaint copy ----------
{
  const W = 1240, H = 1500;
  const { canvas, ctx } = paper(W, H);
  text(ctx, 'FICTIONAL SAMPLE — NOT A REAL DOCUMENT', W / 2, 110, 26, { bold: true, color: '#c62828', align: 'center' });
  text(ctx, 'COPY OF COMPLAINT', W / 2, 190, 46, { bold: true, align: 'center' });
  let y = rows(ctx, [['Police station', 'SAMPLE POLICE STATION'], ['Complaint No.', 'CIB 1 / 123 / 456'], ['Complainant', 'A.B. PERERA (NIC 199610312345)'], ['Item lost', 'Passport No. N0000000'], ['Date reported', '2026-11-28']], 100, 320, W - 200, 120);
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(140, y + 140); ctx.bezierCurveTo(200, y + 80, 240, y + 180, 320, y + 120); ctx.stroke();
  ctx.strokeStyle = '#6a1b9a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(800, y + 120, 95, 0, Math.PI * 2); ctx.stroke();
  text(ctx, 'STATION', 800, y + 112, 24, { bold: true, color: '#6a1b9a', align: 'center' });
  text(ctx, 'STAMP', 800, y + 142, 24, { bold: true, color: '#6a1b9a', align: 'center' });
  mark(ctx, 1, 70, 290, [90, 270, W - 180, 220]);
  mark(ctx, 2, 70, 620, [90, 610, W - 180, 110]);
  mark(ctx, 3, 70, y + 60, [100, y + 20, W - 200, 230]);
  watermark(ctx, W, H);
  save('police-report.png', canvas);
}
