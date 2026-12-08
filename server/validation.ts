import { z } from 'zod';
import type { GovernmentService } from '../src/types';
import { ApiError } from './errors';

export const language = z.enum(['en', 'si', 'ta']);
export const chatImageContext = z.strictObject({
  attachmentKind: z.enum(['image', 'document']).optional(),
  isDocument: z.boolean().optional(),
  detectedServiceId: z.string().regex(/^[a-z0-9-]{1,64}$/).optional(),
  documentType: z.string().trim().min(1).max(120),
  readability: z.enum(['clear', 'partial', 'unreadable']),
  summary: z.string().trim().min(1).max(500),
  spokenGreeting: z.string().trim().min(1).max(260).optional(),
  visibleDetails: z.array(z.string().trim().min(1).max(120)).max(8).default([]),
  missingOrUnclear: z.array(z.string().trim().min(1).max(120)).max(8).default([]),
  searchKeywords: z.array(z.string().trim().min(1).max(60)).max(10).default([]),
});
export const chatImageQuery = z.object({
  language: language.optional(),
  fileName: z.string().trim().min(1).max(160).optional(),
});
export const chatRequest = z.strictObject({
  message: z.string().trim().min(1).max(1200),
  language: language.optional(),
  mode: z.enum(['standard', 'live']).optional(),
  serviceId: z.string().regex(/^[a-z0-9-]{1,64}$/).optional(),
  imageContext: chatImageContext.optional(),
  history: z.array(z.strictObject({
    role: z.enum(['user', 'assistant']),
    content: z.string().max(1200),
  })).max(6).default([]),
});
export const intentRequest = z.strictObject({
  text: z.string().trim().min(1).max(300),
  language: language.optional(),
});
export const scenarioAnswers = z.record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9]{0,39}$/), z.union([z.string().max(50), z.boolean()]))
  .refine((answers) => Object.keys(answers).length <= 12);
export const assessmentRequest = z.strictObject({
  sessionId: z.uuid(),
  serviceId: z.string().max(64).optional(),
  answers: scenarioAnswers,
  evidenceIds: z.array(z.uuid()).max(12),
  language: language.optional(),
});
export const uploadQuery = z.object({
  sessionId: z.uuid(),
  serviceId: z.string().max(64).optional(),
  requirementId: z.string().max(64),
  syntheticConsent: z.literal('yes'),
});
export const transcribeQuery = z.object({
  language: language.optional(),
});
export const speakRequest = z.strictObject({
  text: z.string().trim().min(1).max(2000),
  language,
  voice: z.enum(['Kore', 'Puck']).optional(),
});

export function validateScenario(service: GovernmentService, answers: z.infer<typeof scenarioAnswers>) {
  for (const [key, value] of Object.entries(answers)) {
    if (!service.eligibilityQuestions.some((question) => question.id === key && question.options.some((option) => option.value === value))) {
      throw new ApiError(400, 'INVALID_SCENARIO', 'Choose the listed answers for this service.');
    }
  }
  return answers;
}
