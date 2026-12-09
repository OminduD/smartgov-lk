import { z } from 'zod';

const modelName = z.string().regex(/^gemini-[a-z0-9.-]+$/);
const apiKey = z.string().trim().min(1).optional();

const environmentSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  GEMINI_API_KEY: apiKey,
  GEMINI_DOCUMENT_API_KEY: apiKey,
  GEMINI_VOICE_API_KEY: apiKey,
  GEMINI_MODEL: modelName.default('gemini-3.1-flash-lite'),
  GEMINI_DOCUMENT_MODEL: modelName.optional(),
  GEMINI_VOICE_MODEL: modelName.optional(),
  /** Comma-separated models tried in order after the primary one hits a quota (429) or overload (503). */
  GEMINI_FALLBACK_MODELS: z.string().regex(/^gemini-[a-z0-9.-]+(\s*,\s*gemini-[a-z0-9.-]+)*$/).default('gemini-3.5-flash-lite,gemini-3.1-flash-lite'),
  GEMINI_TTS_MODEL: modelName.default('gemini-3.8-flash-tts'),
  ENABLE_SYNTHETIC_ANALYSIS: z.enum(['true', 'false']).default('false'),
});

export type ServerConfig = ReturnType<typeof getConfig>;

/** Resolves the Gemini API keys: core (chat), document (image/document with fallback to core), and voice (STT + TTS with fallback to core). */
export function resolveApiKeys(config: ServerConfig) {
  return {
    core: config.GEMINI_API_KEY,
    document: config.GEMINI_DOCUMENT_API_KEY ?? config.GEMINI_API_KEY,
    voice: config.GEMINI_VOICE_API_KEY ?? config.GEMINI_API_KEY,
  };
}

export function getConfig(env: NodeJS.ProcessEnv = process.env) {
  const parsed = environmentSchema.safeParse(env);
  if (!parsed.success) {
    throw new Error(`Invalid server settings: ${parsed.error.issues.map((issue) => issue.path[0]).join(', ')}`);
  }
  return parsed.data;
}
