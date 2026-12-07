# SmartGov LK (CivicReady) — Feature Register

| Feature | Category | Status | Notes / Verification |
|---|---|---|---|
| Personalized Citizen Dashboard | Newly Implemented | Implemented & Tested | Real-state metrics (`summary.test.ts`), deadlines, saved services, reminders |
| Intelligent Service Discovery | Improved | Implemented & Tested | EN/SI/TA search, aliases, suggestions, URL persistence, out-of-scope guidance (`search.test.ts`) |
| Service Comparison (`/compare`) | Newly Implemented | Implemented & Tested | Side-by-side matrix (`compare.test.ts`), unavailable values shown honestly |
| Advanced AI Citizen Assistant | Improved | Implemented & Partially Tested | Direct workflow start, reset chat, offline fallback; live Gemini requires API key |
| Eligibility & Requirements Wizard | Existing / Improved | Implemented & Tested | Conditional applicability (`readinessEngine.test.ts`, `app.test.ts`) |
| Smart Application Journey | Improved | Implemented & Tested | 7-step save/resume, exact `requirementId` matching, auto-invalidation |
| Document Intelligence | Improved | Implemented & Tested | Pairwise name/NIC/address checks, upload-order independence, byte/MIME validation |
| Document Conflict Resolution Center | Newly Implemented | Implemented & Tested | Structured conflicts with direct requirement replacement & recalculation |
| Advanced Readiness Engine | Improved | Implemented & Tested | Deterministic mandatory/optional/conditional scoring & consistency gates |
| Downloadable Preparation Report | Newly Implemented | Implemented & Tested | EN/SI/TA Markdown export + sanitized JSON (`exportReport.test.ts`) |
| Privacy-Focused Document Wallet | Improved | Implemented | In-memory session inventory, status filter, clear-all, masked fields |
| Application Preparation Tracker | Newly Implemented | Implemented & Tested | 6 local preparation statuses (`tracker.test.ts`), separate from official status |
| Smart In-App Reminders | Newly Implemented | Implemented & Tested | Missing docs, conflicts, deadlines, expiry, dismissal & prefs (`reminders.test.ts`) |
| Multilingual Experience (EN/SI/TA) | Improved | Implemented & Tested | 100% key parity (`locales.test.ts`); human native review pending |
| PWA Manifest | Newly Implemented | Implemented & Smoke-Checked | `public/manifest.webmanifest` served at `/manifest.webmanifest`; no unsafe API caching |
| Email / SMS / Push Notifications | Planned / Out of Scope | Not Implemented | Explicitly not claimed; in-app reminders only |
| Live Gemini Multimodal Smoke | Blocked (No API Key) | Not Verified | Tested via mocked `Generate` adapter in `app.test.ts` |
