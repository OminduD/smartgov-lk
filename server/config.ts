import { z } from 'zod';

const environmentSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  GEMINI_API_KEY: z.string().trim().min(1).optional(),
  GEMINI_MODEL: z.string().regex(/^gemini-[a-z0-9.-]+$/).default('gemini-3.1-flash-lite'),
  GEMINI_DOCUMENT_MODEL: z.string().regex(/^gemini-[a-z0-9.-]+$/).optional(),
  ENABLE_SYNTHETIC_ANALYSIS: z.enum(['true', 'false']).default('false'),
});

export function getConfig(env: NodeJS.ProcessEnv = process.env) {
  const parsed = environmentSchema.safeParse(env);
  if (!parsed.success) {
    throw new Error(`Invalid server settings: ${parsed.error.issues.map((issue) => issue.path[0]).join(', ')}`);
  }
  return parsed.data;
}
