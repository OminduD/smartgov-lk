import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LiveScanGate,
  SAMPLE_HEIGHT,
  SAMPLE_WIDTH,
  computeFrameDifference,
  computeFrameSignature,
} from './liveFrameScanner';

/** Renders a synthetic paper document with text lines inside a sub-rectangle of the frame. */
function makeDocumentInSceneRgba(
  docRect: { x0: number; y0: number; x1: number; y1: number },
  bgValue = 60,
  paperValue = 235,
  inkValue = 30,
  lineShift = 0,
  width = SAMPLE_WIDTH,
  height = SAMPLE_HEIGHT
): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let v = bgValue;
      if (x >= docRect.x0 && x < docRect.x1 && y >= docRect.y0 && y < docRect.y1) {
        const relY = y - docRect.y0 + lineShift;
        const relX = x - docRect.x0;
        const isTextLine = relY % 4 === 1 && relX > 3 && relX < docRect.x1 - docRect.x0 - 3 && relX % 3 !== 0;
        v = isTextLine ? inkValue : paperValue;
      }
      const idx = (y * width + x) * 4;
      rgba[idx] = v;
      rgba[idx + 1] = v;
      rgba[idx + 2] = v;
      rgba[idx + 3] = 255;
    }
  }
  return rgba;
}

function makeFlatRgba(
  value: number,
  width = SAMPLE_WIDTH,
  height = SAMPLE_HEIGHT
): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const idx = i * 4;
    rgba[idx] = value;
    rgba[idx + 1] = value;
    rgba[idx + 2] = value;
    rgba[idx + 3] = 255;
  }
  return rgba;
}

test('computeFrameSignature detects document object bounding box and ignores empty background', () => {
  const darkSig = computeFrameSignature(makeFlatRgba(10));
  assert.ok(darkSig.meanBrightness < 20);
  assert.equal(darkSig.detectedObject, null);

  const emptyDeskSig = computeFrameSignature(makeFlatRgba(140));
  assert.equal(emptyDeskSig.detectedObject, null);

  const docSig = computeFrameSignature(
    makeDocumentInSceneRgba({ x0: 18, y0: 12, x1: 78, y1: 60 })
  );
  assert.ok(docSig.detectedObject !== null, 'Expected document object to be detected');
  assert.ok(docSig.detectedObject.confidence >= 0.42);
  assert.ok(docSig.detectedObject.x >= 0.1 && docSig.detectedObject.x <= 0.25);
  assert.ok(docSig.detectedObject.width >= 0.5 && docSig.detectedObject.width <= 0.75);
});

test('LiveScanGate searches when no object is present, tracks object box, and auto-scans on lock', () => {
  const gate = new LiveScanGate({
    steadyTicksRequired: 2,
    minAutoScanIntervalMs: 6_500,
  });

  const emptyDesk = computeFrameSignature(makeFlatRgba(120));
  const searching = gate.evaluate(emptyDesk, 500);
  assert.equal(searching.shouldScan, false);
  assert.equal(searching.status, 'searching');
  assert.equal(searching.trackedBox, null);

  const docA = computeFrameSignature(
    makeDocumentInSceneRgba({ x0: 18, y0: 12, x1: 78, y1: 60 }, 60, 235, 30, 0)
  );
  const docAShifted = computeFrameSignature(
    makeDocumentInSceneRgba({ x0: 28, y0: 14, x1: 88, y1: 62 }, 60, 235, 30, 1)
  );
  const docB = computeFrameSignature(
    makeDocumentInSceneRgba({ x0: 16, y0: 10, x1: 80, y1: 62 }, 60, 200, 95, 2)
  );

  // Document enters frame
  const enter = gate.evaluate(docA, 1_000);
  assert.equal(enter.shouldScan, false);
  assert.equal(enter.status, 'stabilizing');
  assert.ok(enter.trackedBox !== null);

  // Moving document resets steady counter
  const moved = gate.evaluate(docAShifted, 1_350);
  assert.equal(moved.shouldScan, false);
  assert.equal(moved.status, 'stabilizing');

  // Holding steady triggers auto-scan
  gate.evaluate(docAShifted, 1_700);
  const lockedTrigger = gate.evaluate(docAShifted, 2_050);
  assert.equal(lockedTrigger.shouldScan, true);
  assert.equal(lockedTrigger.status, 'scanning');
  assert.ok(lockedTrigger.trackedBox !== null);

  gate.markScanStarted(docAShifted, 2_050);
  gate.markScanCompleted(docAShifted, 3_000, true);

  // Same document stays locked without duplicate API calls
  const locked = gate.evaluate(docAShifted, 12_000);
  assert.equal(locked.shouldScan, false);
  assert.equal(locked.status, 'locked');

  // New document resets motion on transition, then triggers rescan after holding steady
  assert.ok(computeFrameDifference(docAShifted.luma, docB.luma, docB.detectedObject) > 0.08);
  assert.equal(gate.evaluate(docB, 10_000).shouldScan, false);
  assert.equal(gate.evaluate(docB, 10_350).shouldScan, false);
  const newScan = gate.evaluate(docB, 10_700);
  assert.equal(newScan.shouldScan, true);
});
