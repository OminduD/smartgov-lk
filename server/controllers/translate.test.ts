import test from 'node:test';
import assert from 'node:assert/strict';
import type { Generate } from '../ai/gemini';
import { contentKey } from '../../src/lib/i18n-content/key';
import { translateTexts } from './translate';

test('content keys are stable and whitespace-insensitive', () => {
  assert.equal(contentKey('Bring your NIC.'), contentKey('  Bring   your NIC. '));
  assert.notEqual(contentKey('Bring your NIC.'), contentKey('Bring your NIC'));
});

test('translations come back in order; repeats are served from memory', async () => {
  let calls = 0;
  const generate: Generate = async (req) => {
    calls += 1;
    const texts = JSON.parse((req.parts[0] as { text: string }).text) as string[];
    return { translations: texts.map((t) => `TA:${t}`) };
  };
  const first = await translateTexts({ language: 'ta', texts: ['Zzq unique one', 'Zzq unique two'] }, generate);
  assert.deepEqual(first.translations, ['TA:Zzq unique one', 'TA:Zzq unique two']);
  const again = await translateTexts({ language: 'ta', texts: ['Zzq unique two'] }, generate);
  assert.deepEqual(again.translations, ['TA:Zzq unique two']);
  assert.equal(calls, 1);
});

test('incomplete model output is refused, bad input rejected', async () => {
  const short: Generate = async () => ({ translations: [] });
  await assert.rejects(translateTexts({ language: 'si', texts: ['Zzq another'] }, short), /incomplete/);
  await assert.rejects(translateTexts({ language: 'fr', texts: ['x'] }, short));
});
