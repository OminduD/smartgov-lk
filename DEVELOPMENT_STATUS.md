# CivicReady development status

## Current milestone

| Completion measurement | Estimate | Basis |
|---|---:|---|
| Original passport MVP | **94%** | Previous 92% baseline plus a fixed mobile overflow regression, verified PDF generation, and tested provider errors and contextual retrieval. Uses the original passport-only scope. |
| Expanded multi-service platform | **88%** | Independent weighted assessment for service coverage, shared workflow, RAG and reliability, localization/accessibility, deployment/privacy, and demo readiness. The three guide scopes work locally. Native-speaker review and container deployment remain. |

The original [audit](PROJECT_AUDIT.md) remains unchanged. The following expansion results supersede the historical phase status below.

| Expansion work | Result |
|---|---|
| Passport stability | Live 390 px Chromium run passed after content-wrapping fixes. Four extracted PDFs counted, readiness reached 100%, and Chrome generated a printable PDF. Provider failure tests and contextual follow-ups passed. |
| Shared registry and service coverage | The [registry](src/data/services/registry.ts) supplies scope, aliases, sources, procedure, rules and extraction profiles. Added certified birth certificate copy (paper request) and first-time light-vehicle licence (computerized office, NIC). |
| RAG, multilingual assistance and UI | Service-filtered ranking plus script aliases and topic terms. Unsupported/ambiguous queries abstain. Sinhala/Tamil choice and optional auto-detection are tested for routing and configuration. Translation quality still requires native review. New guide and conditional checklist routes passed at 390 px. |
| Document intelligence and reports | Per-item schema, calendar-valid date checks, a six-month NTMI threshold, scoped duplicate detection and Unicode-aware comparisons. Reports identify conditional and unresolved items, link steps and sources, and show corrective action priority. |
| Live expansion tests | Birth copy returned RGD citations and reached **100%** with both counter-collection PDFs. Driving returned DMT citations, analyzed the NTMI sample, and reached **33%** with two mandatory items absent. A complete driving assessment reached 100% with the test-only model adapter. |
| Test and security outcomes | All **22 tests**, TypeScript and production builds passed. npm audit reported zero advisories. An exact-key and signature scan found no matches across the source worktree, Git history or frontend bundles. Production on port 8080 passed checks for serving, deep links, the upload gate and metadata-only error logs. No dependencies added. |
| Deployment and demo | [Demo scripts and review checklist](DEMO_GUIDE.md), [Cloud Run deployment steps](README.md#cloud-run-deployment-after-approval) and source-upload exclusions are ready. Docker CLI is installed but its engine could not be reached. No deployment, cloud resources or billing changes. |

### Candidate assessment

| Candidate | Decision |
|---|---|
| Birth certificate copy | Implemented. Clear paper and online separation, official B 63, and a useful conditional postal case. [Registrar General guidance](https://www.rgd.gov.lk/web/index.php/en/services/civil-registration/birth/obtain-certified-copies-translations) |
| Driving licence | Implemented for first-time light vehicles through a computerized office with NIC. DMT publishes identity requirements, medical timing and tests. [DMT guidance](https://dmt.gov.lk/index.php?catid=12&id=48&itemid=164&lang=en&option=com_content&view=article) |
| First-time NIC | Deferred. Different certifying officers, age groups and alternative identity evidence need separate scenarios. [DRP guidance](https://drp.gov.lk/en/normal.php) |
| Passport renewal | Deferred. Current online procedures cover prior holders, with different handling for lost and special cases. [Immigration notice](https://www.immigration.gov.lk/pages_e.php?id=65) |
| Police clearance | Deferred. The service has official online material and a longer, more sensitive applicant-history workflow. [Sri Lanka Police portal](https://eservices.police.lk/ClearanceCertificate/apply) |

Expansion estimate weights are 30% coverage, 25% shared workflow, 15% reliability, 10% language/accessibility, 10% deployment/privacy and 10% demo. Assessed completion in those areas is 95%, 96%, 90%, 65%, 65% and 90% respectively.

### Expansion changes and next work

- [Service definitions](src/data/services/civilServices.ts), [retrieval](server/knowledge/retrieval.ts), [chat](server/controllers/chat.ts), [analysis](server/documents/evidence.ts), [scoring](src/lib/validation/readinessEngine.ts), [HTTP tests](server/app.test.ts), [live expansion test](scripts/expanded-smoke.mjs) and the existing React pages now share one catalogue and workflow.
- The initial JavaScript bundle dropped from approximately 869 kB to 462 kB minified by loading the chart-heavy dashboard separately. Source paths remain direct links, and long links no longer expand the mobile layout.
- Next, run the remaining complete driving fixture set with live Gemini and review Sinhala/Tamil wording with native speakers. Then smoke the Docker image on a running engine and rehearse with the authorized audience. The browser and API smokes deliberately use only fictional files.

## Original MVP verification record

| Area | Audit weight | Current estimate | Verification |
|---|---:|---:|---|
| Frontend | 18% | 90% | Live 390 px Chromium journey reached the printable report. Other viewports, actual print output and accessibility review remain. |
| Backend | 10% | 95% | HTTP integration and Vite proxy checks passed. In-memory evidence limits operations to one instance. |
| Gemini | 12% | 95% | Real structured English chat and synthetic PDF extraction verified. Provider quota and language quality vary by project and query. |
| RAG | 12% | 90% | Service-scoped retrieval, abstention and citation validation passed. The live answer linked to official department sources. Citation IDs are validated, while model paraphrases still require quality review. |
| Document processing | 15% | 95% | Four real PDF analyses in Chromium and live JPEG/PNG extraction via the API. File-size/signature controls, wrong-type checks, missing fields and mismatches tested. |
| Government knowledge base | 13% | 95% | First-time, adult, in-person passport facts and conditions trace to official sources. Exact fees and processing promises stay out of the guide. Direct tools could not consistently open the ordinary-passport page, but its indexed department content was cross-checked with supporting official documents. |
| Security and privacy | 10% | 85% | Server-only key, synthetic consent, same-origin requests, rate/body controls, masked responses and ephemeral session evidence. Legacy browser storage is outside the active journey and may remain on devices that used the old prototype. |
| Testing | 5% | 95% | 17 automated tests passed, including the HTTP journey, proxy origin regression and failure paths. Separate live checks verified provider and browser behavior. |
| Deployment readiness | 5% | 70% | Production Vite and API builds, local static hosting and deep links passed. Container definition prepared. Local Docker daemon was unavailable, and cloud deployment was outside authorization. |

## Phase status

| Phase | Result |
|---|---|
| 0 — Baseline and fixes | Completed. The starting tree had only the audit plus pre-existing manifest/lockfile work. Nine baseline tests passed. The mandatory residence rule, cross-service passport citations and false-ready gates have regression coverage. |
| 1–4 — Backend, Gemini, knowledge and RAG | Implemented and verified at the API level. No new runtime dependencies. Express serves the API, Gemini is configurable, and a manually reviewed small index replaces fixture retrieval on the active path. |
| 5–9 — Citizen assistant, checklist, documents, scoring and UX | Verified through the live local English browser journey. Wrong-type, incomplete, unreadable, missing and pending results are exercised by automated checks. In-person passport readiness only. |
| 10 — Languages | English verified as the end-to-end baseline. Sinhala/Tamil model response language and intent aliases implemented. Translated outputs, complete localized UI and native-speaker quality review remain unverified. |
| 11–13 — Security, checks and demonstration | Core local checks complete. Built-in fictional PDFs exercise complete, incomplete, and blank evidence. The live browser run exercised the complete case and the live API run exercised the missing case. The incomplete and unreadable outcomes were tested against the test-only provider adapter. |
| 14 — Documentation and hosting preparation | README, env template and Dockerfile updated. Cloud hosting and a local container run remain unverified. |

## Verification evidence

- Origin handling now accepts browser-marked same-origin requests when a reverse proxy rewrites the API Host. Browsers on another site and opaque iframe origins remain blocked. The regression test also verifies that a forwarded host alone cannot grant access.
- `npm run lint` and `npm test` passed. **17 tests passed** across two suites. Tests cover service isolation, ambiguity, invalid citations, malformed provider output, file validation, API behavior, proxy origin handling, absence of personal fields in responses, cross-document inconsistency and deterministic gates.
- `npm run build` passed and emitted the landing assets, browser bundle and separate Node server. The main browser bundle still exceeds Vite's advisory size threshold.
- The dev command returned the backend health response through the Vite proxy and served a deep-link entry point.
- `node scripts/live-smoke.mjs` returned four grounded passport claims with four department references and analyzed an actual synthetic birth-certificate PDF. The readiness API returned **25%** and **three missing mandatory documents**.
- A separate API smoke sent a synthetic birth-certificate JPEG and synthetic photo-acknowledgment PNG. Gemini extracted the required fields and both items passed their configured readiness checks.
- Chromium headless shell passed the real browser journey at **390 px** using live Gemini. The browser opened official citations, analyzed four fictional PDFs, showed **100%**, and opened the printable report. The browser renderer needed isolated headless startup with Chromium's internal sandbox disabled in this Windows test environment. The app itself uses ordinary browser runtime settings.
- Locked dependencies produced **zero advisories** in `npm audit`. The Git-ignored `.env` was not modified. An in-memory scan compared the configured credential and standard secret signatures against tracked files, Git history blobs and the generated frontend JavaScript. No matches were found and no secrets were emitted.

## Modified files and decisions

- [Server API](server/app.ts), [Gemini adapter](server/ai/gemini.ts), [retrieval](server/knowledge/retrieval.ts), [chat controller](server/controllers/chat.ts), and [evidence handling](server/documents/evidence.ts). Same-origin Vite proxy locally and SPA serving from Express in production.
- [Passport facts and rules](src/data/passport.ts), [synthetic PDFs](src/data/syntheticPassport.ts), [readiness engine](src/lib/validation/readinessEngine.ts), and typed [browser API](src/lib/api/civicApi.ts). The provider extracts and explains. Server rules own the score and readiness status. An opaque in-memory session scopes temporary evidence.
- Existing pages, workspace shell, wizard, uploader and reports now use the active API journey. Browser state retains guest working data only in memory. Other service fixtures and simulated account code remain in the repository for historical/test coverage, outside the active scope.
- [Dev launcher](scripts/dev.mjs), [live smoke](scripts/live-smoke.mjs), [browser smoke](scripts/browser-smoke.mjs), [test suite](server/app.test.ts), [README](README.md), [environment template](.env.example) and [Dockerfile](Dockerfile). Preserved the pre-existing esbuild version change and existing npm lockfile.

## Remaining work

- **Next task:** Rehearse the live demo using the organizer's fictional evidence and check model response quality in Sinhala and Tamil with native speakers. Estimate **2–4 hours**.
- Review additional screen sizes and keyboard/manual accessibility, confirm native-language accuracy and consider route-level code splitting. Estimate **6–10 hours**.
- After separate authorization, build and smoke the container under an available Docker engine and verify Cloud Run settings, secret binding and a private demo audience. Estimate **2–4 hours** plus platform access. No resources or billing changed.
- Other service journeys, real identity documents, permanent history, platform authentication, and government approval are outside the local demo milestone.
