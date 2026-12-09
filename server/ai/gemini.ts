import { createHash } from 'node:crypto';
import { GoogleGenAI, ThinkingLevel, type Part } from '@google/genai';
import { z } from 'zod';
import { resolveApiKeys, type ServerConfig } from '../config';
import { ApiError } from '../errors';

export type GenerateTask =
  | 'chat' | 'document' | 'transcribe'
  | 'intent' | 'check' | 'patch' | 'formMap' | 'letter' | 'formAssist' | 'discover' | 'prepare' | 'assistForm' | 'translate';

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
  const status = typeof error === 'object' && error && 'status' in error ? Number(error.status) : undefined;
  if (status === 429) return new ApiError(429, 'AI_RATE_LIMIT', 'Gemini quota is currently exhausted. Try again later.');
  if (status === 401 || status === 403 || (status === 400 && error instanceof Error && /API_KEY_INVALID|API key not valid/i.test(error.message))) {
    return new ApiError(503, 'AI_CONFIGURATION', 'The service operator needs to check the Gemini API key or project permissions.');
  }
  if (status === 400) {
    // The public message stays generic; in development, show why (usually a response-schema feature Gemini refuses).
    if (process.env.NODE_ENV !== 'production' && error instanceof Error) console.warn('Gemini 400:', error.message.slice(0, 500));
    return new ApiError(502, 'AI_INPUT_REJECTED', 'Civic AI could not read this. Try a shorter question, or a clearer photo or PDF.');
  }
  if (status === 404) return new ApiError(503, 'AI_MODEL_UNAVAILABLE', 'The configured Gemini model is unavailable.');
  if (status === 408 || status === 504 || (error instanceof Error && /abort|timeout/i.test(error.name))) {
    return new ApiError(504, 'AI_TIMEOUT', 'Gemini did not respond in time. Retry when ready.');
  }
  return new ApiError(503, 'AI_UNAVAILABLE', 'Gemini is temporarily unavailable. Try again.');
}

type GenerateRequest = Parameters<Generate>[0];
type ModelClient = Pick<GoogleGenAI, 'models'>;

/** Tasks that read or classify (no reasoning needed): thinking is turned down to the minimum. */
const extractionTasks = new Set<GenerateTask>(['document', 'transcribe', 'intent', 'check', 'patch', 'formMap', 'letter', 'formAssist', 'assistForm', 'translate']);
/** Tasks whose answers are reusable for identical input. `check` is cached too: same bytes → same reading. */
const slowTasks = new Set<GenerateTask>(['check', 'formMap', 'document', 'discover', 'prepare']);
const cachedTasks = new Set<GenerateTask>(['intent', 'formMap', 'letter', 'check', 'formAssist', 'discover', 'prepare', 'assistForm', 'translate']);
const documentTasks = new Set<GenerateTask>(['document', 'check', 'patch', 'formMap', 'letter']);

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

export function cacheKey(task: GenerateTask, model: string, instructions: string, parts: Part[], schemaJson: unknown) {
  return createHash('sha256').update(JSON.stringify([task, model, instructions, parts, schemaJson])).digest('hex');
}

const splitList = (value: string | undefined) => (value ?? '').split(',').map((item) => item.trim()).filter(Boolean);

function statusOf(error: unknown) {
  return typeof error === 'object' && error && 'status' in error ? Number(error.status) : undefined;
}

/** How long a model/key pair should rest after a quota or overload error (ms), or 0 if the error isn't a capacity error. */
export function cooldownFor(error: unknown): number {
  const status = statusOf(error);
  // A model-side deadline is an overload too: rest briefly and try the next model.
  if (status === 504) return 30 * 1000;
  if (status !== 429 && status !== 503) return 0;
  const message = error instanceof Error ? error.message : String(error);
  return /per ?day|daily|PerDay|quota.*day/i.test(message) ? 60 * 60 * 1000 : 60 * 1000;
}

export interface GeneratorOptions {
  clientFactory?: (apiKey: string) => ModelClient | undefined;
  now?: () => number;
}

export function createGenerator(config: ServerConfig, options: GeneratorOptions = {}): Generate {
  const keys = resolveApiKeys(config);
  const now = options.now ?? (() => Date.now());
  const factory = options.clientFactory ?? createGenAiClient;
  const clientsByKey = new Map<string, ModelClient>();
  const getClient = (apiKey: string) => {
    let client = clientsByKey.get(apiKey);
    if (!client) {
      client = factory(apiKey);
      if (client) clientsByKey.set(apiKey, client);
    }
    return client;
  };
  const cooldownUntil = new Map<string, number>();
  const cache = createResponseCache(300, 6 * 60 * 60 * 1000, now);
  const fallbackModels = splitList(config.GEMINI_FALLBACK_MODELS);
  let rotation = 0;
  // Search grounding has its own (often zero) quota: a refusal there must not rest the key for normal calls.
  let searchBlockedUntil = 0;

  const primaryFor = (task: GenerateTask): { keys: string[]; model: string } => {
    if (task === 'transcribe') return { keys: splitList(keys.voice), model: config.GEMINI_VOICE_MODEL ?? config.GEMINI_MODEL };
    if (documentTasks.has(task)) return { keys: splitList(keys.document), model: config.GEMINI_DOCUMENT_MODEL ?? config.GEMINI_MODEL };
    return { keys: splitList(keys.core), model: config.GEMINI_MODEL };
  };

  const callModel = async (client: ModelClient, model: string, request: GenerateRequest, jsonSchema: unknown, thinking: boolean) => {
    const result = await client.models.generateContent({
      model,
      contents: [{ role: 'user', parts: request.parts }],
      config: {
        systemInstruction: request.instructions,
        responseMimeType: 'application/json',
        responseJsonSchema: jsonSchema,
        maxOutputTokens: request.maxOutputTokens ?? 1800,
        temperature: 0.1,
        ...(thinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } } : {}),
        ...(request.search ? { tools: [{ googleSearch: {} }] } : {}),
        // Reading a whole multi-page document takes longer than a chat turn.
        abortSignal: AbortSignal.timeout(request.search ? 90_000 : slowTasks.has(request.task) ? 50_000 : 27_000),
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
    if (!primary.keys.length) throw new ApiError(503, 'AI_NOT_CONFIGURED', 'The operator needs to configure Gemini on the server.');
    if (request.search && searchBlockedUntil > now()) throw new ApiError(503, 'SEARCH_UNAVAILABLE', 'Google Search grounding is not available right now.');
    const { $schema: _schema, ...jsonSchema } = z.toJSONSchema(request.schema);
    const models = [...new Set([primary.model, ...fallbackModels])];
    const offset = rotation++ % primary.keys.length;
    const rotatedKeys = [...primary.keys.slice(offset), ...primary.keys.slice(0, offset)];
    const useCache = cachedTasks.has(task);
    let lastError: unknown;

    for (const model of models) {
      const key = useCache ? cacheKey(task, model, request.instructions, request.parts, jsonSchema) : '';
      if (useCache) {
        const hit = cache.get(key);
        if (hit !== undefined) return structuredClone(hit);
      }
      for (const apiKey of rotatedKeys) {
        const slot = `${apiKey}|${model}`;
        if ((cooldownUntil.get(slot) ?? 0) > now()) continue;
        const client = getClient(apiKey);
        if (!client) continue;
        try {
          let value: unknown;
          try {
            value = await callModel(client, model, request, jsonSchema, extractionTasks.has(task));
          } catch (error) {
            // Older models reject thinking levels: retry once without it rather than failing the user.
            if (statusOf(error) === 400 && error instanceof Error && /thinking/i.test(error.message)) {
              value = await callModel(client, model, request, jsonSchema, false);
            } else throw error;
          }
          if (useCache) cache.set(key, value);
          return value;
        } catch (error) {
          lastError = error;
          if (request.search && statusOf(error) === 429) {
            searchBlockedUntil = now() + 60 * 60 * 1000;
            throw new ApiError(503, 'SEARCH_UNAVAILABLE', 'Google Search grounding is not available right now.');
          }
          const rest = cooldownFor(error);
          if (!rest) throw providerError(error);
          cooldownUntil.set(slot, now() + rest);
        }
      }
    }
    throw lastError ? providerError(lastError) : new ApiError(429, 'AI_RATE_LIMIT', 'Gemini quota is currently exhausted. Try again later.');
  };
}
