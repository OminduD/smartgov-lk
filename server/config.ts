import { z } from 'zod';

const modelName = z.string().regex(/^gemini-[a-z0-9.-]+$/);
const apiKeyList = z.string().optional();

const environmentSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  GEMINI_API_KEY: apiKeyList,
  GEMINI_DOCUMENT_API_KEY: apiKeyList,
  GEMINI_VOICE_API_KEY: apiKeyList,
  GEMINI_MODEL: modelName.default('gemini-3.1-flash-lite'),
  GEMINI_DOCUMENT_MODEL: modelName.optional(),
  GEMINI_VOICE_MODEL: modelName.optional(),
  /** Comma-separated models tried in order after the primary one hits a quota (429) or overload (503). */
  GEMINI_FALLBACK_MODELS: z.string().regex(/^gemini-[a-z0-9.-]+(\s*,\s*gemini-[a-z0-9.-]+)*$/).default('gemini-3.5-flash-lite,gemini-3.1-flash-lite'),
  GEMINI_TTS_MODEL: modelName.default('gemini-3.8-flash-tts'),
  ENABLE_SYNTHETIC_ANALYSIS: z.enum(['true', 'false']).default('false'),
});

export type ServerConfig = ReturnType<typeof getConfig>;

/** Dedicated document and voice keys override the shared list when configured. */
export function resolveApiKeys(config: ServerConfig) {
  const parseKeys = (value = '') => [...new Set(value.split(',').map((key) => key.trim()).filter(Boolean))];
  const core = parseKeys(config.GEMINI_API_KEY);
  const document = parseKeys(config.GEMINI_DOCUMENT_API_KEY);
  const voice = parseKeys(config.GEMINI_VOICE_API_KEY);
  return {
    core,
    document: document.length ? document : core,
    voice: voice.length ? voice : core,
  };
}

export function getConfig(env: NodeJS.ProcessEnv = process.env) {
  const parsed = environmentSchema.safeParse(env);
  if (!parsed.success) {
    throw new Error(`Invalid server settings: ${parsed.error.issues.map((issue) => issue.path[0]).join(', ')}`);
  }
  return parsed.data;
}
