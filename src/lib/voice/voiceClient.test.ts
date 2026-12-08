import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeTranscript, resolveFinalTranscript } from './voiceClient';

test('normalizeTranscript trims and collapses repeated whitespace', () => {
  assert.equal(normalizeTranscript('  how   to  apply \n for passport  '), 'how to apply for passport');
});

test('resolveFinalTranscript keeps live preview when backend transcript matches', () => {
  assert.deepEqual(
    resolveFinalTranscript('how   to apply', '  how to apply '),
    { transcript: 'how to apply', matchesLivePreview: true }
  );
});

test('resolveFinalTranscript flags correction when backend transcript fixes errors', () => {
  assert.deepEqual(
    resolveFinalTranscript('how to aply passport', 'How to apply for a passport?'),
    { transcript: 'How to apply for a passport?', matchesLivePreview: false }
  );
});

test('resolveFinalTranscript falls back to live preview if backend transcript is empty', () => {
  assert.deepEqual(
    resolveFinalTranscript('how to apply', '   '),
    { transcript: 'how to apply', matchesLivePreview: true }
  );
});

test('resolveFinalTranscript uses backend transcript when live preview had no words', () => {
  assert.deepEqual(
    resolveFinalTranscript('', 'Renew my NIC'),
    { transcript: 'Renew my NIC', matchesLivePreview: false }
  );
});

test('resolveFinalTranscript returns empty non-matching result when both are empty', () => {
  assert.deepEqual(
    resolveFinalTranscript('  ', ''),
    { transcript: '', matchesLivePreview: false }
  );
});
