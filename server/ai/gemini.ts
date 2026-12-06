import { GoogleGenAI, type Part } from '@google/genai';
import { z } from 'zod';
import type { getConfig } from '../config';
import { ApiError } from '../errors';

export type Generate = (request: {
  task: 'chat' | 'document';
  instructions: string;
  parts: Part[];
  schema: z.ZodType;
}) => Promise<unknown>;

export function providerError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  const status = typeof error === 'object' && error && 'status' in error ? Number(error.status) : undefined;
  if (status === 429) return new ApiError(429, 'AI_RATE_LIMIT', 'Gemini quota is currently exhausted. Try again later.');
  if (status === 401 || status === 403 || (status === 400 && error instanceof Error && /API_KEY_INVALID|API key not valid/i.test(error.message))) {
    return new ApiError(503, 'AI_CONFIGURATION', 'The demo operator needs to check the Gemini API key or project permissions.');
  }
  if (status === 400) return new ApiError(502, 'AI_INPUT_REJECTED', 'Gemini rejected this input. Try a shorter question or a different synthetic file.');
  if (status === 404) return new ApiError(503, 'AI_MODEL_UNAVAILABLE', 'The configured Gemini model is unavailable.');
  if (status === 408 || status === 504 || (error instanceof Error && /abort|timeout/i.test(error.name))) {
    return new ApiError(504, 'AI_TIMEOUT', 'Gemini did not respond in time. Retry when ready.');
  }
  return new ApiError(503, 'AI_UNAVAILABLE', 'Gemini is temporarily unavailable. Try again.');
}

export function createGenerator(config: ReturnType<typeof getConfig>): Generate {
  const client = config.GEMINI_API_KEY ? new GoogleGenAI({
    apiKey: config.GEMINI_API_KEY,
    httpOptions: { timeout: 25_000, retryOptions: { attempts: 1 } },
  }) : undefined;
  return async ({ task, instructions, parts, schema }) => {
    if (!client) throw new ApiError(503, 'AI_NOT_CONFIGURED', 'The operator needs to configure Gemini on the server.');
    const { $schema: _schema, ...jsonSchema } = z.toJSONSchema(schema);
    try {
      const result = await client.models.generateContent({
        model: task === 'document' ? config.GEMINI_DOCUMENT_MODEL ?? config.GEMINI_MODEL : config.GEMINI_MODEL,
        contents: [{ role: 'user', parts }],
        config: {
          systemInstruction: instructions,
          responseMimeType: 'application/json',
          responseJsonSchema: jsonSchema,
          maxOutputTokens: 1800,
          temperature: 0.1,
          abortSignal: AbortSignal.timeout(27_000),
        },
      });
      try {
        return JSON.parse(result.text ?? '');
      } catch {
        throw new ApiError(502, 'AI_OUTPUT_INVALID', 'Gemini did not return a usable result. Try again.');
      }
    } catch (error) {
      throw providerError(error);
    }
  };
}
