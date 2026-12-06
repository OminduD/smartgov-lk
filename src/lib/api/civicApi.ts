import type { ChatMessage, GovernmentService, ReadinessReport, SupportedLanguage, UploadedDocument } from '@/src/types';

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

function post<T>(path: string, value: unknown) {
  return request<T>(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) });
}

export const civicApi = {
  services: () => request<GovernmentService[]>('/services'),
  service: (id: string) => request<GovernmentService>(`/services/${encodeURIComponent(id)}`),
  chat: (input: { message: string; language?: SupportedLanguage; serviceId?: string; history: { role: ChatMessage['role']; content: string }[] }) =>
    post<ChatMessage>('/chat', input),
  analyze: (sessionId: string, serviceId: string, requirementId: string, file: Blob) =>
    request<UploadedDocument>(`/documents/analyze?${new URLSearchParams({ sessionId, serviceId, requirementId, syntheticConsent: 'yes' })}`, {
      method: 'POST', headers: { 'Content-Type': file.type || 'application/octet-stream' }, body: file,
    }),
  assess: (sessionId: string, serviceId: string, answers: Record<string, string | boolean>, evidenceIds: string[]) =>
    post<ReadinessReport>('/readiness/assess', { sessionId, serviceId, answers, evidenceIds }),
  remove: (sessionId: string, id: string) =>
    request<void>(`/documents/${encodeURIComponent(id)}?${new URLSearchParams({ sessionId })}`, { method: 'DELETE' }),
};
