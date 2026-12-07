# SmartGov LK (CivicReady) — Improvement Plan

## Completed Phases (`feature/smartgov-next-generation`)
- **Phase 0 (Audit & Baseline)**: Preserved `backup/codex-baseline`, branched `feature/smartgov-next-generation`, fixed `npm test` for Node.js 24 (`tsx --test`), and restored pairwise consistency checks.
- **Phase 1–2 (Dashboard, Discovery & Assistant)**: Implemented real-state Citizen Dashboard, Saved/Recently Viewed services, Search suggestions, Out-of-scope natural-language guidance, Service Comparison (`/compare`), Assistant workflow launch, Reset chat, and offline fallback guidance.
- **Phase 3–4 (Workflow, Conflict Center, Reports & Wallet)**: Implemented `ConflictResolutionCenter`, unified `derivePreparationStatus` tracker, `buildSmartReminders` + preferences, Markdown & sanitized JSON report export, and filterable Privacy-Focused Document Wallet.
- **Phase 5–6 (PWA, Tests & Verification)**: Added safe `manifest.webmanifest`, expanded automated test suite from 22 to 36 passing tests, verified `tsc --noEmit`, `npm run build`, `npm audit --omit=dev`, and production HTTP smoke checks.

## Pending / Future Work
- Native-speaker review of Sinhala and Tamil translations.
- Browser-based 390 px mobile responsive & print layout verification.
- Live Gemini API smoke testing (`scripts/live-smoke.mjs`, `scripts/expanded-smoke.mjs`) with a configured `GEMINI_API_KEY`.
- Service Worker offline caching (only if needed, strictly excluding `/api/*` and document data).
