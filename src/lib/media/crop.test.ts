import test from 'node:test';
import assert from 'node:assert/strict';
import { boxWithinCrop, cropRect } from './crop';

test('cropRect maps 0–1000 boxes to pixels with padding, clamping and a 900 px cap', () => {
  assert.deepEqual(cropRect(1000, 2000, [100, 200, 200, 400], 0), { sx: 200, sy: 200, sw: 200, sh: 200, dw: 200, dh: 200 });
  const padded = cropRect(1000, 1000, [100, 100, 200, 200], 2);
  assert.deepEqual([padded.sx, padded.sy, padded.sw, padded.sh], [80, 80, 140, 140]);
  const edge = cropRect(1000, 1000, [0, 0, 50, 50], 5);
  assert.deepEqual([edge.sx, edge.sy], [0, 0], 'padding never goes off the image');
  const big = cropRect(1600, 1200, [0, 0, 1000, 1000], 0);
  assert.equal(Math.max(big.dw, big.dh), 900);
  assert.equal(big.dw / big.dh, 1600 / 1200);
});

test('boxWithinCrop re-expresses the box inside its crop', () => {
  const rect = cropRect(1000, 1000, [100, 100, 200, 300], 0);
  assert.deepEqual(boxWithinCrop(1000, 1000, [100, 100, 200, 300], rect), [0, 0, 1000, 1000]);
  const padded = cropRect(1000, 1000, [400, 400, 600, 600], 10);
  assert.deepEqual(boxWithinCrop(1000, 1000, [400, 400, 600, 600], padded).map(Math.round), [250, 250, 750, 750]);
});
