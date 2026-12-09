import type { ChatImageContext, ChatMessage, DocumentCheck, GovernmentService, Problem, ReadinessReport, SupportedLanguage, UploadedDocument } from '@/src/types';

export class CivicApiError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, { ...options, signal: options?.signal ?? AbortSignal.timeout(35_000) });
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') {
      throw new CivicApiError('The request timed out.', 'REQUEST_TIMEOUT');
    }
    throw new Error('CivicReady could not reach the API. Check your connection and retry.');
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.ok) {
    throw new CivicApiError(result?.error?.message ?? 'The CivicReady API is unavailable.', result?.error?.code);
  }
  return result.data as T;
}

function post<T>(path: string, value: unknown, signal?: AbortSignal) {
  return request<T>(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value), signal });
}

import type { ServiceDefinition } from '@/src/data/services/registry';
/** A Civic-AI-built service as it travels over JSON (aliases as RegExp sources). */
export type SerialisedDefinition = Omit<ServiceDefinition, 'aliases'> & { aliases: string[] };
export interface PrepareGuide {
  summary: string;
  steps: Array<{ title: string; detail: string }>;
  looksRight: string[];
  mistakes: string[];
  sources: Array<{ title: string; url: string }>;
}

export interface ApiHealth {
  status: string;
  aiConfigured: boolean;
  aiFeatures?: {
    chat: boolean;
    document: boolean;
    voiceInput: boolean;
    tts: boolean;
  };
  syntheticAnalysisEnabled: boolean;
}

export const civicApi = {
  health: () => request<ApiHealth>('/health'),
  services: () => request<GovernmentService[]>('/services'),
  intent: (text: string, language: SupportedLanguage, signal?: AbortSignal) =>
    request<{ matches: Array<{ serviceId: string; confidence: 'high' | 'medium' }>; source: 'local' | 'ai' }>('/intent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, language }),
      signal,
    }),
  service: (id: string) => request<GovernmentService>(`/services/${encodeURIComponent(id)}`),
  chat: (input: { message: string; language?: SupportedLanguage; mode?: 'standard' | 'live'; serviceId?: string; imageContext?: ChatImageContext; history: { role: ChatMessage['role']; content: string }[] }) =>
    post<ChatMessage>('/chat', input),
  analyzeChatAttachment: (file: Blob, fileName?: string, language?: SupportedLanguage, signal?: AbortSignal) => {
    const params = new URLSearchParams();
    if (language) params.set('language', language);
    if (fileName) params.set('fileName', fileName.slice(0, 160));
    const query = params.toString() ? `?${params.toString()}` : '';
    return request<ChatImageContext>(`/chat/attachment${query}`, {
      method: 'POST',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
      signal,
    });
  },
  analyzeChatImage: (file: Blob, language?: SupportedLanguage, signal?: AbortSignal) => {
    const query = language ? `?${new URLSearchParams({ language })}` : '';
    return request<ChatImageContext>(`/chat/image${query}`, {
      method: 'POST',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
      signal,
    });
  },
  transcribeAudio: (audio: Blob, language?: SupportedLanguage, signal?: AbortSignal) => {
    const query = language ? `?${new URLSearchParams({ language })}` : '';
    return request<{ transcript: string; language: SupportedLanguage }>(`/voice/transcribe${query}`, {
      method: 'POST',
      headers: { 'Content-Type': audio.type || 'audio/webm' },
      body: audio,
      signal,
    });
  },
  speakText: async (text: string, language: SupportedLanguage, signal?: AbortSignal, voice?: 'Kore' | 'Puck'): Promise<Blob> => {
    let response: Response;
    try {
      response = await fetch('/api/voice/speak', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, language, ...(voice ? { voice } : {}) }),
        signal: signal ?? AbortSignal.timeout(35_000),
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw error;
      }
      if (error instanceof Error && error.name === 'TimeoutError') {
        throw new CivicApiError('The voice request timed out.', 'REQUEST_TIMEOUT');
      }
      throw new Error('CivicReady could not reach the voice service. Check your connection and retry.');
    }
    if (!response.ok) {
      const result = await response.json().catch(() => null);
      throw new CivicApiError(result?.error?.message ?? 'Voice playback is unavailable.', result?.error?.code);
    }
    return await response.blob();
  },
  analyze: (sessionId: string, serviceId: string, requirementId: string, file: Blob) =>
    request<UploadedDocument>(`/documents/analyze?${new URLSearchParams({ sessionId, serviceId, requirementId, syntheticConsent: 'yes' })}`, {
      method: 'POST', headers: { 'Content-Type': file.type || 'application/octet-stream' }, body: file, signal: AbortSignal.timeout(70_000),
    }),
  formAssist: (body: { formId: string; fieldId?: string; question: string; language: SupportedLanguage; answers?: Record<string, string>; image?: string }, signal?: AbortSignal) =>
    post<{ answer: string; followUps: string[] }>('/forms/assist', body, signal),
  locateFormPage: (formId: string, page: number, image: Blob) =>
    request<{ x: { a: number; b: number }; y: { a: number; b: number }; residual: number; used: number }>(`/forms/${formId}/locate?page=${page}`, {
      method: 'POST', headers: { 'Content-Type': image.type || 'image/jpeg' }, body: image, signal: AbortSignal.timeout(60_000),
    }),
  screenshotGuide: (image: Blob, input: { language: SupportedLanguage; serviceId?: string; question?: string }, signal?: AbortSignal) => {
    const params = new URLSearchParams({ language: input.language });
    if (input.serviceId) params.set('serviceId', input.serviceId);
    if (input.question) params.set('question', input.question.slice(0, 400));
    return request<import('@/src/lib/media/filledSample').ScreenshotGuide>(`/assist/screenshot?${params}`, {
      method: 'POST', headers: { 'Content-Type': image.type || 'image/jpeg' }, body: image, signal: signal ?? AbortSignal.timeout(80_000),
    });
  },
  draftFormPage: (serviceId: string, requirementId: string, page: number, image: Blob) =>
    request<{ title: string; page: number; fields: import('@/src/features/packs/types').DraftField[] }>(`/forms/draft?${new URLSearchParams({ serviceId, requirementId, page: String(page) })}`, {
      method: 'POST', headers: { 'Content-Type': image.type || 'image/jpeg' }, body: image, signal: AbortSignal.timeout(70_000),
    }),
  discoverService: (question: string, language: SupportedLanguage) =>
    post<{ serviceId: string; built: boolean; definition?: SerialisedDefinition }>('/services/discover', { question, language }, AbortSignal.timeout(150_000)),
  discoveredService: (id: string) => request<SerialisedDefinition>(`/services/discovered/${encodeURIComponent(id)}`),
  prepareGuide: (serviceId: string, requirementId: string, language: SupportedLanguage) =>
    post<PrepareGuide>('/requirements/prepare', { serviceId, requirementId, language }, AbortSignal.timeout(100_000)),
  formStatus: (formId: string) =>
    request<{ status: 'same' | 'changed' | 'fallback'; lastModified?: string; checkedAt: string; sourceUrl: string }>(`/forms/${formId}/status`),
  assess: (sessionId: string, serviceId: string, answers: Record<string, string | boolean>, evidenceIds: string[], language?: SupportedLanguage) =>
    post<ReadinessReport & { problems: Problem[]; checks?: DocumentCheck[] }>('/readiness/assess', { sessionId, serviceId, answers, evidenceIds, ...(language ? { language } : {}) }),
  remove: (sessionId: string, id: string) =>
    request<void>(`/documents/${encodeURIComponent(id)}?${new URLSearchParams({ sessionId })}`, { method: 'DELETE' }),
};
