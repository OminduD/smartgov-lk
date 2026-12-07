# SmartGov LK (CivicReady) — Project Handoff

## Architecture Overview
- **Frontend**: React 19 + Vite 8 + TypeScript + Tailwind CSS 4 + React Router 7 (`src/`).
- **Backend**: Express 4 + Zod + `@google/genai` (`server/`), bundled via esbuild to `build/server.mjs`.
- **Knowledge & Rules**: Manually curated service registry (`src/data/services/registry.ts`, `src/data/passport.ts`, `src/data/services/civilServices.ts`) and deterministic readiness/consistency engine (`src/lib/validation/readinessEngine.ts`).

## Git Branches
- **Baseline branch**: `backup/codex-baseline` (`cb502c2`).
- **Previous improvement branch**: `feature/antigravity-improvements` (`8859c59`).
- **Next-Generation development branch**: `feature/smartgov-next-generation` (all new features, tests, and docs).
- **Main branch**: `main` (untouched at `2bfcdd7`).

## Implemented Next-Generation Features
- **Personalized Citizen Dashboard** (`src/pages/DashboardPage.tsx`, `src/lib/dashboard/summary.ts`): Real-state metrics, Application Preparation Tracker, In-App Smart Reminders, Personal Deadlines, Saved Services, and Readiness Chart.
- **Intelligent Service Discovery & Comparison** (`src/lib/services/search.ts`, `src/pages/ServicesPage.tsx`, `src/pages/ServiceDetailPage.tsx`, `src/pages/CompareServicesPage.tsx`, `src/lib/services/compare.ts`): Sinhala/Tamil/English search, form/department aliases (`B63`, `K35A`, `DMT`, `RGD`), search suggestions, URL filter persistence, Saved/Recently Viewed services, honest out-of-scope guidance (e.g., lost NIC), and side-by-side comparison.
- **Advanced AI Citizen Assistant** (`src/pages/AssistantPage.tsx`): Direct "Start preparation workflow" action on service cards, conversation reset, and deterministic offline/fallback verified-guide suggestions when Gemini is unavailable.
- **Document Conflict Resolution Center** (`src/components/workflow/ConflictResolutionCenter.tsx`, `src/pages/ApplicationWorkflowPage.tsx`): Structured issue breakdown with direct requirement replacement and readiness recalculation.
- **Downloadable Preparation Report** (`src/lib/report/exportReport.ts`, `src/pages/ReportPage.tsx`): Multilingual Markdown summary (`.md`) and sanitized JSON export without exposing raw personal identifiers.
- **Privacy-Focused Document Wallet & Reminders** (`src/pages/DocumentsPage.tsx`, `src/lib/notifications/reminders.ts`, `src/pages/SettingsPage.tsx`): Session-only in-memory document inventory with status filter, clear-all control, and configurable in-app reminder preferences.
- **Safe PWA Manifest** (`public/manifest.webmanifest`, `index.html`): Installable web app manifest without unsafe API/document caching.

## Setup & Run Instructions
```powershell
npm ci
Copy-Item .env.example .env   # Optional: add GEMINI_API_KEY for live Gemini features
npm run dev                   # Starts Vite UI (http://127.0.0.1:3000) + API (port 3001)
```

For production:
```powershell
npm run build
npm start
```

## Verification Commands
- `npm test` — Runs all 36 automated tests (`tsx --test`).
- `npm run lint` — Runs TypeScript check (`tsc --noEmit`).
- `npm run build` — Builds production client (`dist/`) and server (`build/server.mjs`).
