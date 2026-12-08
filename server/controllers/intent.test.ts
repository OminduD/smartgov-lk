import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app';
import { getConfig } from '../config';
import type { Generate } from '../ai/gemini';
import { ApiError } from '../errors';
import { rankLocalIntent } from '../../src/lib/services/intent';

test('local intent ranking is confident only for a single alias match', () => {
  assert.deepEqual(rankLocalIntent('passport').confident, { serviceId: 'passport-new', confidence: 'high' });
  assert.equal(rankLocalIntent('K35A').confident?.serviceId, 'passport-new');
  assert.equal(rankLocalIntent('lost my NIC').confident?.serviceId, 'nic-replacement');
  assert.equal(rankLocalIntent('going abroad for a job').confident, null);
  assert.equal(rankLocalIntent('pizza').confident, null);
  assert.deepEqual(rankLocalIntent('   ').suggestions, []);
  assert.ok(rankLocalIntent('birth').suggestions.some((s) => s.id === 'birth-certificate-copy'));
  assert.ok(rankLocalIntent('a').suggestions.length <= 5);
});

async function startApp(t: test.TestContext, generate: Generate) {
  const server = createApp(getConfig({ GEMINI_API_KEY: 'test' }), generate).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  return (text: string) => fetch(`${base}/intent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, language: 'en' }),
  }).then(async (res) => ({ status: res.status, body: await res.json() }));
}

test('POST /api/intent answers locally first and asks Gemini only when local matching cannot decide', async (t) => {
  const prompts: string[] = [];
  const intent = await startApp(t, async (request) => {
    assert.equal(request.task, 'intent');
    const text = JSON.stringify(request.parts);
    prompts.push(text);
    if (/abroad/.test(text)) return { matches: [{ serviceId: 'passport-new', confidence: 'high' }, { serviceId: 'police-clearance', confidence: 'medium' }] };
    return { matches: [] };
  });

  for (const [text, id] of [['passport', 'passport-new'], ['K35A', 'passport-new'], ['lost my NIC', 'nic-replacement']] as const) {
    const res = await intent(text);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data, { matches: [{ serviceId: id, confidence: 'high' }], source: 'local' });
  }
  assert.equal(prompts.length, 0, 'alias matches spend no tokens');

  const abroad = await intent('going abroad for a job');
  assert.equal(abroad.body.data.source, 'ai');
  assert.equal(abroad.body.data.matches[0].serviceId, 'passport-new');
  assert.equal(abroad.body.data.matches.length, 2);

  const pizza = await intent('pizza');
  assert.deepEqual(pizza.body.data, { matches: [], source: 'ai' });

  const bad = await intent('x'.repeat(301));
  assert.equal(bad.status, 400);
});

test('POST /api/intent falls back to local suggestions when Gemini is unavailable', async (t) => {
  const intent = await startApp(t, async () => { throw new ApiError(429, 'AI_RATE_LIMIT', 'quota'); });
  const res = await intent('certificate');
  assert.equal(res.status, 200);
  assert.equal(res.body.data.source, 'local');
  assert.ok(res.body.data.matches.length > 0);
  assert.ok(res.body.data.matches.every((m: { confidence: string }) => m.confidence === 'medium'));
});
