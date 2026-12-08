import test from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { getConfig } from '../config';
import { cooldownFor, createGenerator, createResponseCache } from './gemini';

type Call = { key: string; model: string; thinking: boolean };

function fakeClients(behaviour: (call: Call) => unknown) {
  const calls: Call[] = [];
  const factory = (key: string) => ({
    models: {
      generateContent: async (req: { model: string; config: { thinkingConfig?: unknown } }) => {
        const call = { key, model: req.model, thinking: Boolean(req.config.thinkingConfig) };
        calls.push(call);
        const out = behaviour(call);
        if (out instanceof Error) throw out;
        return { text: JSON.stringify(out) };
      },
    },
  }) as never;
  return { calls, factory };
}
const err = (status: number, message = 'quota') => Object.assign(new Error(message), { status });
const request = { task: 'chat' as const, instructions: 'x', parts: [{ text: 'hi' }], schema: z.object({ ok: z.boolean() }) };

test('falls back to the next model on 429 and cools the exhausted model down', async () => {
  let clock = 0;
  const { calls, factory } = fakeClients(({ model }) => (model === 'gemini-a' ? err(429) : { ok: true }));
  const generate = createGenerator(getConfig({ GEMINI_API_KEY: 'k1', GEMINI_MODEL: 'gemini-a', GEMINI_FALLBACK_MODELS: 'gemini-b' }), { clientFactory: factory, now: () => clock });
  assert.deepEqual(await generate(request), { ok: true });
  assert.deepEqual(calls.map((c) => c.model), ['gemini-a', 'gemini-b']);
  await generate(request);
  assert.deepEqual(calls.map((c) => c.model).slice(2), ['gemini-b'], 'cooling model is skipped');
  clock += 61_000;
  await generate(request);
  assert.equal(calls.at(-2)?.model, 'gemini-a', 'model is retried after the cooldown');
});

test('rotates comma-separated API keys and tries the next key on quota errors', async () => {
  const { calls, factory } = fakeClients(({ key }) => (key === 'k1' ? err(429) : { ok: true }));
  const generate = createGenerator(getConfig({ GEMINI_API_KEY: 'k1, k2', GEMINI_MODEL: 'gemini-a', GEMINI_FALLBACK_MODELS: 'gemini-a' }), { clientFactory: factory });
  assert.deepEqual(await generate(request), { ok: true });
  assert.deepEqual(calls.map((c) => c.key), ['k1', 'k2']);
});

test('non-capacity errors are not retried on other models', async () => {
  const { calls, factory } = fakeClients(() => err(404, 'not found'));
  const generate = createGenerator(getConfig({ GEMINI_API_KEY: 'k1', GEMINI_MODEL: 'gemini-a', GEMINI_FALLBACK_MODELS: 'gemini-b' }), { clientFactory: factory });
  await assert.rejects(generate(request), { code: 'AI_MODEL_UNAVAILABLE' });
  assert.equal(calls.length, 1);
});

test('caches intent answers and turns thinking down for extraction tasks only', async () => {
  const { calls, factory } = fakeClients(() => ({ ok: true }));
  const generate = createGenerator(getConfig({ GEMINI_API_KEY: 'k1' }), { clientFactory: factory });
  await generate({ ...request, task: 'intent' });
  await generate({ ...request, task: 'intent' });
  assert.equal(calls.length, 1, 'second identical intent call is served from cache');
  assert.equal(calls[0].thinking, true);
  await generate(request);
  await generate(request);
  assert.equal(calls.length, 3, 'chat is never cached');
  assert.equal(calls[1].thinking, false);
});

test('retries without thinking when a model rejects the thinking level', async () => {
  const { calls, factory } = fakeClients(({ thinking }) => (thinking ? err(400, 'thinking_level is not supported') : { ok: true }));
  const generate = createGenerator(getConfig({ GEMINI_API_KEY: 'k1' }), { clientFactory: factory });
  assert.deepEqual(await generate({ ...request, task: 'intent' }), { ok: true });
  assert.deepEqual(calls.map((c) => c.thinking), [true, false]);
});

test('cooldown length and LRU cache expiry', () => {
  assert.equal(cooldownFor(err(429, 'Requests per minute exceeded')), 60_000);
  assert.equal(cooldownFor(err(429, 'GenerateRequestsPerDayPerProjectPerModel exhausted')), 3_600_000);
  assert.equal(cooldownFor(err(500)), 0);
  let clock = 0;
  const cache = createResponseCache(2, 1000, () => clock);
  cache.set('a', 1); cache.set('b', 2); cache.get('a'); cache.set('c', 3);
  assert.equal(cache.get('b'), undefined, 'least recently used entry is evicted');
  assert.equal(cache.get('a'), 1);
  clock = 2000;
  assert.equal(cache.get('a'), undefined, 'entries expire');
});
