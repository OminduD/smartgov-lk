import test from 'node:test';
import assert from 'node:assert/strict';
import { timeStretchMonoPcm } from './timeStretchAudio';

test('timeStretchMonoPcm shortens duration by rate without NaNs or clipping on pitched waveform', () => {
  const sampleRate = 24_000;
  const durationSec = 1.0;
  const input = new Float32Array(sampleRate * durationSec);
  const freq = 190; // typical female fundamental voice pitch
  for (let i = 0; i < input.length; i++) {
    input[i] = 0.6 * Math.sin((2 * Math.PI * freq * i) / sampleRate);
  }

  const rate = 1.22;
  const stretched = timeStretchMonoPcm(input, sampleRate, rate);
  const expectedLen = Math.round(input.length / rate);

  assert.equal(stretched.length, expectedLen);
  let maxAbs = 0;
  for (let i = 0; i < stretched.length; i++) {
    assert.ok(!Number.isNaN(stretched[i]), `NaN at sample ${i}`);
    if (Math.abs(stretched[i]) > maxAbs) maxAbs = Math.abs(stretched[i]);
  }
  assert.ok(maxAbs > 0.45 && maxAbs <= 0.75, `Expected clean amplitude, got ${maxAbs}`);
});
