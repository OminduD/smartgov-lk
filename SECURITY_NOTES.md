# Security & Privacy Notes

## Implemented Protections
1. **No Raw PII in Browser Storage**: Uploaded documents, extracted field values, chat history, and readiness reports are kept strictly in React memory and server-side ephemeral session memory (~30-minute TTL). Only non-sensitive UI preferences (`theme`, `savedServiceIds`, `recentServiceIds`, `deadlines`, `reminderPreferences`) are persisted in `localStorage`.
2. **Server-Side Masking & Export Sanitization**: `server/documents/evidence.ts` masks extracted values (`Present (hidden)`) before returning responses to the browser, and `sanitizeReportForExport` masks any remaining comparison values before JSON download.
3. **Upload & API Controls**: `server/documents/files.ts` enforces 4 MiB max size, magic-byte + trailer verification for PDF/JPEG/PNG, and rejects encrypted PDFs. `server/app.ts` enforces rate limits, concurrency ceiling (4), Fetch Metadata / Origin checks, and `ENABLE_SYNTHETIC_ANALYSIS` gating.
4. **Prompt Injection Resistance**: `server/controllers/chat.ts` and `server/documents/evidence.ts` wrap user questions, history, and extracted data as JSON data, validate outputs with strict Zod schemas, and resolve citation IDs strictly against server-side retrieved passages.
5. **Safe PWA Scope**: `public/manifest.webmanifest` provides installability metadata without a service worker that could accidentally cache `/api/*` responses or personal documents.

## Remaining Risks & Limitations
- **Unauthenticated Guest Sessions**: The current milestone uses guest UUID sessions without user login/authentication; anyone with physical access to an open browser tab can view the active in-memory session until reload or reset.
- **Live Gemini API Data Handling**: When `GEMINI_API_KEY` is configured, synthetic document bytes are sent to the Gemini Developer API; real citizen identity documents must not be uploaded in this demo.
