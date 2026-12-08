export type AskDetail = { question?: string; formId?: string; formFieldId?: string; live?: boolean };

/** Builds the Civic AI URL: an optional question is sent on arrival; `live` opens Live mode. */
export function assistantUrl(detail: AskDetail = {}) {
  const params = new URLSearchParams();
  if (detail.question) params.set('q', detail.question);
  if (detail.live) params.set('live', '1');
  const qs = params.toString();
  return `/assistant${qs ? `?${qs}` : ''}`;
}
