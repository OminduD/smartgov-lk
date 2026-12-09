import { createHash } from 'node:crypto';
import { GoogleGenAI, ThinkingLevel, type Part } from '@google/genai';
import { z } from 'zod';
import { resolveApiKeys, type ServerConfig } from '../config';
import { ApiError } from '../errors';

export type GenerateTask =
  | 'chat' | 'document' | 'transcribe'
  | 'intent' | 'check' | 'patch' | 'formMap' | 'letter' | 'formAssist' | 'discover' | 'prepare' | 'assistForm' | 'assistContent' | 'translate';

export type Generate = (request: {
  task: GenerateTask;
  instructions: string;
  parts: Part[];
  schema: z.ZodType;
  /** Defaults to 1800. Keep small for classification-style tasks. */
  maxOutputTokens?: number;
  /** Ground the answer with Google Search (for services we have no reviewed data for). */
  search?: boolean;
}) => Promise<unknown>;

/** Creates a configured GoogleGenAI client when an API key is provided. */
export function createGenAiClient(apiKey: string | undefined): GoogleGenAI | undefined {
  return apiKey
    ? new GoogleGenAI({
        apiKey,
        httpOptions: { timeout: 95_000, retryOptions: { attempts: 1 } },
      })
    : undefined;
}

export function providerError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  const status = statusOf(error);
  if (status === 429) return new ApiError(429, 'AI_RATE_LIMIT', 'Gemini quota is currently exhausted. Try again later.');
  if (status === 401 || status === 403 || (status === 400 && error instanceof Error && /API_KEY_INVALID|API_KEY_EXPIRED|API key (?:not valid|expired)/i.test(error.message))) {
    return new ApiError(503, 'AI_CONFIGURATION', 'The service operator needs to check the Gemini API key or project permissions.');
  }
  if (status === 400) {
    return new ApiError(502, 'AI_INPUT_REJECTED', 'Civic AI could not read this. Try a shorter question, or a clearer photo or PDF.');
  }
  if (status === 404) return new ApiError(503, 'AI_MODEL_UNAVAILABLE', 'The configured Gemini model is unavailable.');
  if (isTimeout(error)) {
    return new ApiError(504, 'AI_TIMEOUT', 'Gemini did not respond in time. Retry when ready.');
  }
  return new ApiError(503, 'AI_UNAVAILABLE', 'Gemini is temporarily unavailable. Try again.');
}

type GenerateRequest = Parameters<Generate>[0];
type ModelClient = Pick<GoogleGenAI, 'models'>;

/** Tasks that read or classify (no reasoning needed): thinking is turned down to the minimum. */
const extractionTasks = new Set<GenerateTask>(['document', 'transcribe', 'intent', 'check', 'patch', 'formMap', 'letter', 'formAssist', 'assistForm', 'assistContent', 'translate']);
/** Tasks whose answers are reusable for identical input. `check` is cached too: same bytes → same reading. */
const slowTasks = new Set<GenerateTask>(['check', 'formMap', 'document', 'discover', 'prepare', 'assistContent']);
const cachedTasks = new Set<GenerateTask>(['intent', 'formMap', 'letter', 'check', 'formAssist', 'discover', 'prepare', 'assistForm', 'assistContent', 'translate']);
const documentTasks = new Set<GenerateTask>(['document', 'check', 'patch', 'formMap', 'letter', 'assistContent']);

/** Small LRU with TTL, keyed by a sha256 of the whole request. */
export function createResponseCache(max = 300, ttlMs = 6 * 60 * 60 * 1000, now = () => Date.now()) {
  const entries = new Map<string, { value: unknown; expires: number }>();
  return {
    get(key: string) {
      const hit = entries.get(key);
      if (!hit) return undefined;
      if (hit.expires <= now()) { entries.delete(key); return undefined; }
      entries.delete(key);
      entries.set(key, hit);
      return hit.value;
    },
    set(key: string, value: unknown) {
      entries.delete(key);
      entries.set(key, { value, expires: now() + ttlMs });
      while (entries.size > max) entries.delete(entries.keys().next().value as string);
    },
    get size() { return entries.size; },
  };
}

function cacheKey(request: GenerateRequest, model: string, schemaJson: unknown) {
  const { task, instructions, parts, search = false } = request;
  return createHash('sha256').update(JSON.stringify([task, model, instructions, parts, schemaJson, search])).digest('hex');
}

function statusOf(error: unknown) {
  return typeof error === 'object' && error && 'status' in error ? Number(error.status) : undefined;
}

function isTimeout(error: unknown) {
  const status = statusOf(error);
  return status === 408 || status === 504 || (error instanceof Error && /abort|timeout/i.test(error.name));
}

/** Cooldown in milliseconds after a quota error, overload, or timeout. */
export function cooldownFor(error: unknown): number {
  const status = statusOf(error);
  if (isTimeout(error)) return 30 * 1000;
  if (status !== 429 && status !== 503) return 0;
  const message = error instanceof Error ? error.message : String(error);
  return /per ?day|daily|PerDay|quota.*day/i.test(message) ? 60 * 60 * 1000 : 60 * 1000;
}

export interface GeneratorOptions {
  clientFactory?: (apiKey: string) => ModelClient | undefined;
  now?: () => number;
}

/** Shares client reuse, round-robin ordering, and failover across Gemini callers. */
export function createGeminiKeyPool(options: GeneratorOptions = {}) {
  const now = options.now ?? (() => Date.now());
  const factory = options.clientFactory ?? createGenAiClient;
  const clientsByKey = new Map<string, ModelClient>();
  const rotation = new Map<string[], number>();
  const cooldowns = new Map<string, { until: number; error: ApiError }>();

  return {
    rotate(keys: string[]) {
      if (!keys.length) throw new ApiError(503, 'AI_NOT_CONFIGURED', 'The operator needs to configure Gemini on the server.');
      const offset = rotation.get(keys) ?? 0;
      rotation.set(keys, (offset + 1) % keys.length);
      return [...keys.slice(offset), ...keys.slice(0, offset)];
    },

    async tryModel<T>(keys: string[], model: string, call: (client: ModelClient) => Promise<T>, search = false): Promise<T> {
      let lastError: ApiError | undefined;
      let coolingError: ApiError | undefined;
      for (const apiKey of keys) {
        const modelSlot = `${apiKey}|${model}`;
        const searchSlot = `${apiKey}|search`;
        // Grounding has its own quota. A key can still handle ordinary requests after a grounding refusal.
        const searchCooldown = search ? cooldowns.get(searchSlot) : undefined;
        const cooldown = searchCooldown && searchCooldown.until > now() ? searchCooldown : cooldowns.get(modelSlot);
        if (cooldown && cooldown.until > now()) {
          coolingError ??= cooldown.error;
          continue;
        }

        try {
          const client = clientsByKey.get(apiKey) ?? factory(apiKey);
          if (!client) continue;
          clientsByKey.set(apiKey, client);
          return await call(client);
        } catch (error) {
          const mapped = providerError(error);
          if (mapped.code === 'AI_INPUT_REJECTED') throw mapped;
          if (search && mapped.code === 'AI_RATE_LIMIT') {
            lastError = new ApiError(503, 'SEARCH_UNAVAILABLE', 'Google Search grounding is not available right now.');
            cooldowns.set(searchSlot, { until: now() + 60 * 60 * 1000, error: lastError });
          } else {
            lastError = mapped;
            const rest = cooldownFor(error);
            if (rest) cooldowns.set(modelSlot, { until: now() + rest, error: mapped });
          }
        }
      }
      throw lastError ?? coolingError ?? new ApiError(503, 'AI_UNAVAILABLE', 'Gemini is temporarily unavailable. Try again.');
    },
  };
}

export function createGenerator(config: ServerConfig, options: GeneratorOptions = {}): Generate {
  const keys = resolveApiKeys(config);
  const keyPool = createGeminiKeyPool(options);
  const cache = createResponseCache(300, 6 * 60 * 60 * 1000, options.now);
  const fallbackModels = config.GEMINI_FALLBACK_MODELS.split(/\s*,\s*/);

  const primaryFor = (task: GenerateTask): { keys: string[]; model: string } => {
    if (task === 'transcribe') return { keys: keys.voice, model: config.GEMINI_VOICE_MODEL ?? config.GEMINI_MODEL };
    if (documentTasks.has(task)) return { keys: keys.document, model: config.GEMINI_DOCUMENT_MODEL ?? config.GEMINI_MODEL };
    return { keys: keys.core, model: config.GEMINI_MODEL };
  };

  const callModel = async (client: ModelClient, model: string, request: GenerateRequest, jsonSchema: unknown, thinkingLevel?: ThinkingLevel) => {
    const result = await client.models.generateContent({
      model,
      contents: [{ role: 'user', parts: request.parts }],
      config: {
        systemInstruction: request.instructions,
        responseMimeType: 'application/json',
        responseJsonSchema: jsonSchema,
        maxOutputTokens: request.maxOutputTokens ?? 1800,
        temperature: 0.1,
        ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
        ...(request.search ? { tools: [{ googleSearch: {} }] } : {}),
        // Reading a whole multi-page document takes longer than a chat turn.
        abortSignal: AbortSignal.timeout(request.search ? 90_000 : request.task === 'assistContent' ? 85_000 : slowTasks.has(request.task) ? 50_000 : 27_000),
      },
    });
    try {
      const value = JSON.parse(result.text ?? '');
      // Searched answers carry the pages Google returned, so code can check the model's citations.
      const chunks = result.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (request.search && value && typeof value === 'object' && chunks?.length) {
        (value as Record<string, unknown>).groundingPages = chunks.flatMap((c) => (c.web?.uri ? [{ uri: c.web.uri, title: c.web.title ?? '' }] : []));
      }
      return value;
    } catch {
      throw new ApiError(502, 'AI_OUTPUT_INVALID', 'Gemini did not return a usable result. Try again.');
    }
  };

  return async (request) => {
    const { task } = request;
    const primary = primaryFor(task);
    const { $schema: _schema, ...jsonSchema } = z.toJSONSchema(request.schema);
    const models = [...new Set([primary.model, ...fallbackModels])];
    const useCache = cachedTasks.has(task);
    let rotatedKeys: string[] | undefined;
    let lastError: ApiError | undefined;

    for (const model of models) {
      const key = useCache ? cacheKey(request, model, jsonSchema) : '';
      if (useCache) {
        const hit = cache.get(key);
        if (hit !== undefined) return structuredClone(hit);
      }
      try {
        rotatedKeys ??= keyPool.rotate(primary.keys);
        const value = await keyPool.tryModel(rotatedKeys, model, async (client) => {
          const level = task === 'assistContent'
            ? ThinkingLevel.LOW
            : extractionTasks.has(task)
              ? ThinkingLevel.MINIMAL
              : undefined;
          try {
            return await callModel(client, model, request, jsonSchema, level);
          } catch (error) {
            // Older models can reject thinking levels. Retry once without the option.
            if (level && statusOf(error) === 400 && error instanceof Error && /thinking/i.test(error.message)) {
              return callModel(client, model, request, jsonSchema, undefined);
            }
            throw error;
          }
        }, request.search);
        if (useCache) cache.set(key, value);
        return value;
      } catch (error) {
        const mapped = providerError(error);
        if (mapped.code !== 'AI_RATE_LIMIT' && mapped.code !== 'AI_TIMEOUT' && mapped.code !== 'AI_UNAVAILABLE') throw mapped;
        lastError = mapped;
      }
    }
    throw lastError ?? new ApiError(503, 'AI_UNAVAILABLE', 'Gemini is temporarily unavailable. Try again.');
  };
}
