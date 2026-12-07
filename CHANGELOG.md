# Changelog

## [Next Generation] - `feature/smartgov-next-generation`

### Added
- **Personalized Citizen Dashboard**: Real-state metrics (`src/lib/dashboard/summary.ts`), Application Preparation Tracker (`src/lib/workflow/tracker.ts`), In-App Smart Reminders (`src/lib/notifications/reminders.ts`), personal deadlines, and saved services (`src/pages/DashboardPage.tsx`).
- **Service Comparison**: Side-by-side comparison page at `/compare` (`src/pages/CompareServicesPage.tsx`, `src/lib/services/compare.ts`).
- **Document Conflict Resolution Center**: Dedicated conflict & uncertain-field review panel with direct document replacement (`src/components/workflow/ConflictResolutionCenter.tsx`).
- **Report Export**: Multilingual Markdown summary (`.md`) and sanitized JSON export (`src/lib/report/exportReport.ts`, `src/pages/ReportPage.tsx`).
- **Out-of-Scope Natural-Language Guidance**: Honest department referrals for lost NIC, passport renewal, and police clearance (`src/lib/services/search.ts`).
- **PWA Manifest**: Installable `public/manifest.webmanifest` linked in `index.html`.
- **Automated Tests**: Expanded suite to 36 passing tests across 9 test files.

### Changed / Fixed
- **Pairwise Consistency Checks**: Order-independent pairwise comparison for `fullName`, `identificationNumber`, and `address` (`src/lib/validation/readinessEngine.ts`).
- **Node.js 24 Test Runner**: Switched `npm test` to `tsx --test`.
- **Service Discovery & Assistant**: Added saved/recent service tracking, search suggestions, URL persistence for `q`/`category`/`saved`, assistant workflow launch, reset chat, and offline fallback guidance.
- **Document Wallet & Settings**: Added status filtering, clear-all control, and in-app reminder preferences.
