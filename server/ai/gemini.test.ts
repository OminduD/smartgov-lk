import test from 'node:test';
import assert from 'node:assert/strict';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { getConfig } from '../config';
import { cooldownFor, createGenerator, createResponseCache } from './gemini';
import { createSpeechSynthesizer } from './voice';

type Call = { key: string; model: string; thinking: boolean; search: boolean };

function fakeClients(behaviour: (call: Call) => unknown) {
  const calls: Call[] = [];
  const factory = (key: string) => ({
    models: {
      generateContent: async (req: { model: string; config: { thinkingConfig?: unknown; tools?: unknown } }) => {
        const call = { key, model: req.model, thinking: Boolean(req.config.thinkingConfig), search: Boolean(req.config.tools) };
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

test('round-robins unique keys on successful requests', async () => {
  const { calls, factory } = fakeClients(() => ({ ok: true }));
  const generate = createGenerator(getConfig({ GEMINI_API_KEY: 'k1, k2, k1, ' }), { clientFactory: factory });
  await Promise.all([generate(request), generate(request), generate(request)]);
  assert.deepEqual(calls.map((call) => call.key), ['k1', 'k2', 'k1']);
});

const failures = [
  ['an invalid key', err(400, 'API_KEY_INVALID')],
  ['a permission error', err(403)],
  ['a server error', err(500)],
  ['a network error', new TypeError('fetch failed')],
  ['an empty reply', undefined],
] as const;
for (const [name, failure] of failures) {
  test(`uses another key after ${name}`, async () => {
    const { calls, factory } = fakeClients(({ key }) => (key === 'k1' ? failure : { ok: true }));
    const generate = createGenerator(getConfig({ GEMINI_API_KEY: 'k1, k2' }), { clientFactory: factory });
    assert.deepEqual(await generate(request), { ok: true });
    assert.deepEqual(calls.map((call) => call.key), ['k1', 'k2']);
    assert.equal(calls[0].model, calls[1].model);
  });
}

test('aborts an unresponsive SDK request and skips the timed-out key during cooldown', async () => {
  const calls: string[] = [];
  let aborted = false;
  const generate = createGenerator(getConfig({ GEMINI_API_KEY: 'k1,k2' }), {
    clientFactory: (apiKey) => new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: 20,
        retryOptions: { attempts: 1 },
        fetch: async (_url, options) => {
          calls.push(apiKey);
          if (apiKey === 'k1') {
            const signal = options?.signal;
            assert.ok(signal);
            return new Promise<Response>((_resolve, reject) => {
              const guard = setTimeout(() => reject(new Error('The SDK did not abort the request')), 1000);
              signal.addEventListener('abort', () => {
                clearTimeout(guard);
                aborted = true;
                reject(signal.reason);
              }, { once: true });
            });
          }
          return Response.json({ candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] });
        },
      },
    }),
  });
  for (let turn = 0; turn < 3; turn++) assert.deepEqual(await generate(request), { ok: true });
  assert.equal(aborted, true);
  assert.deepEqual(calls, ['k1', 'k2', 'k2', 'k2']);
});

test('tries another key for search quota without cooling the original key for chat', async () => {
  const { calls, factory } = fakeClients(({ key, search }) => (key === 'k1' && search ? err(429) : { ok: true }));
  const generate = createGenerator(getConfig({ GEMINI_API_KEY: 'k1,k2' }), { clientFactory: factory });
  await generate({ ...request, search: true });
  await generate({ ...request, search: true });
  await generate(request);
  assert.deepEqual(calls.map(({ key, search }) => [key, search]), [
    ['k1', true], ['k2', true], ['k2', true], ['k1', false],
  ]);
});

test('speech playback tries the next key in its dedicated list when audio is missing', async () => {
  const calls: string[] = [];
  const synthesize = createSpeechSynthesizer(getConfig({ GEMINI_API_KEY: 'core', GEMINI_VOICE_API_KEY: 'voice1,voice2' }), {
    clientFactory: (key) => ({
      models: {
        generateContent: async () => {
          calls.push(key);
          return key === 'voice1' ? {} : {
            candidates: [{ content: { parts: [{ inlineData: { data: 'AAA=', mimeType: 'audio/L16;rate=24000' } }] } }],
          };
        },
      },
    }) as never,
  });
  const result = await synthesize({ text: 'Hello', language: 'en' });
  assert.equal(result.mimeType, 'audio/wav');
  assert.equal(result.audio.subarray(0, 4).toString(), 'RIFF');
  assert.deepEqual(calls, ['voice1', 'voice2']);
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
