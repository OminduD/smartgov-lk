import test from 'node:test';
import assert from 'node:assert/strict';
import { splitLiveSpokenText } from './liveSentenceSplit';

test('splitLiveSpokenText keeps short single sentences intact', () => {
  assert.deepEqual(splitLiveSpokenText('Sure, I can help with your passport renewal.'), {
    firstChunk: 'Sure, I can help with your passport renewal.',
  });
});

test('splitLiveSpokenText splits two-sentence replies at the first sentence boundary', () => {
  const input =
    'I can help you renew your passport today. Bring your current passport, original NIC, and studio photo slip.';
  assert.deepEqual(splitLiveSpokenText(input), {
    firstChunk: 'I can help you renew your passport today.',
    remainingChunk: 'Bring your current passport, original NIC, and studio photo slip.',
  });
});

test('splitLiveSpokenText does not split prematurely on Rs. or No. abbreviations', () => {
  const input =
    'The standard fee is Rs. 20000 for urgent service. You can submit Form K35A at Battaramulla.';
  assert.deepEqual(splitLiveSpokenText(input), {
    firstChunk: 'The standard fee is Rs. 20000 for urgent service.',
    remainingChunk: 'You can submit Form K35A at Battaramulla.',
  });
});
