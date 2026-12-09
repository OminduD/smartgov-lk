import test from 'node:test';
import assert from 'node:assert/strict';
import { fitPageTransform } from '@/server/controllers/formLocate';
import type { Box } from '@/src/types';
import k35a from './k35a.json';
import { formMapSchema } from './schema';
import { applyUserPages, transformBox } from './transform';

test('fitPageTransform recovers scale and offset and ignores a wild box', () => {
  const t = { x: { a: 0.9, b: 40 }, y: { a: 1.1, b: -30 } };
  const refs: Box[] = [[100, 100, 150, 400], [300, 200, 330, 900], [600, 50, 640, 500], [800, 300, 850, 700]];
  const pairs = refs.map((ref) => ({ ref, found: transformBox(ref, t) }));
  pairs.push({ ref: [400, 400, 450, 600], found: [50, 900, 90, 990] });
  const fit = fitPageTransform(pairs)!;
  assert.ok(Math.abs(fit.x.a - 0.9) < 0.01 && Math.abs(fit.x.b - 40) < 2);
  assert.ok(Math.abs(fit.y.a - 1.1) < 0.01 && Math.abs(fit.y.b + 30) < 2);
  assert.equal(fitPageTransform(pairs.slice(0, 2)), null, 'needs at least three boxes');
});

test('applyUserPages moves only the replaced page, including example parts and option cages', () => {
  const map = formMapSchema.parse(k35a);
  const t = { x: { a: 0.5, b: 100 }, y: { a: 0.5, b: 100 } };
  const out = applyUserPages(map, { 0: { width: 900, height: 1200, transform: t } });
  const before = map.fields.find((f) => f.id === 'type-of-service')!;
  const after = out.fields.find((f) => f.id === 'type-of-service')!;
  assert.deepEqual(after.box, transformBox(before.box, t));
  assert.deepEqual(after.options![1].box, transformBox(before.options![1].box, t));
  assert.deepEqual(after.exampleParts![0].box, transformBox(before.exampleParts![0].box, t));
  const sig = out.fields.find((f) => f.id === 'signature-left')!;
  assert.deepEqual(sig.box, map.fields.find((f) => f.id === 'signature-left')!.box, 'page 2 is untouched');
  assert.equal(out.pages[0].widthPt, 900);
  assert.equal(out.cellPitch, map.cellPitch! * 0.5);
  assert.equal(applyUserPages(map, undefined), map);
});
