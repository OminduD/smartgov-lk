# CivicReady project audit

## 1. Executive summary

**Estimated functional MVP completion: 25%.** CivicReady is a substantial React prototype with eleven routes, eight demonstration service entries, a seven-step preparation flow, and a rules-based readiness calculator. It can illustrate the intended workflow with synthetic data. The repository has no server, live Gemini integration, content-based document extraction, or authenticated data store.

Three findings block a credible assisted passport demo. The exact passport question returns a driving-licence citation. The checklist makes a Grama Niladhari residence confirmation mandatory even though the department's ordinary-passport list does not list it. A mandatory document awaiting analysis can produce a ready status. The first two can misdirect a citizen before an office visit. The third makes the readiness outcome unreliable. [Assistant](src/features/assistant/mockAssistantService.ts#L174) · [Passport data](src/data/mock/services.ts#L141) · [Readiness status rules](src/lib/validation/readinessEngine.ts#L388) · [Department ordinary-passport requirements](https://www.immigration.gov.lk/pages_e.php?id=8)

Keep the existing frontend and build one adult, first-time ordinary passport journey for an applicant in Sri Lanka using a single reviewed application channel. Use a small server-side source corpus and deterministic checklist, then use Gemini to explain the sources and extract fields from synthetic files. Treat the readiness report as preparation guidance. Government staff retain responsibility for authentication, eligibility determinations and approval.

**Audit baseline.** Inspected the working tree on 7 December 2026 at `2bf4373` on `main`. A pre-existing `package.json` edit changed the esbuild range and reordered one entry. An untracked npm lockfile was present alongside the tracked Bun lockfile. Results reflect the installed working-tree dependencies. GitHub settings, hosted AI Studio configuration, cloud credentials, and provider projects were outside the local evidence.

## 2. Actual technology stack

| Layer | Observed implementation |
|---|---|
| Build and runtime | Vite 8.4.1, React/React DOM 19.3.1, TypeScript 7.0.2, React Router DOM 7.18.7 in the current local install. Client-rendered SPA using `BrowserRouter`. Next.js is absent. [Manifest](package.json) · [Routes](src/App.tsx#L16) |
| UI | Tailwind CSS 4.3.5 through the Vite plugin, custom React primitives styled with Tailwind and class-variance-authority, Lucide icons, Recharts, Sonner, Google Fonts. No shadcn registry configuration or generated component manifest. [Vite configuration](vite.config.ts#L7) · [Styles](src/index.css) · [Button](src/components/ui/button.tsx) · [Chart](src/components/readiness/ReadinessChart.tsx) · [HTML](index.html#L12) |
| Forms and validation | Zod, React Hook Form and the Zod resolver for demo account forms. Zod also validates local mock API inputs. [Auth](src/pages/AuthPages.tsx#L1) · [Schemas](src/lib/api/mockApiClient.ts#L27) |
| Server, API and storage | Zod-backed in-process TypeScript facade and React Context. Browser `localStorage` holds the profile, theme, sessions, document metadata and analysis, reports, chats and language. Express is declared without a server entry point. No HTTP application APIs, Firebase SDK, Firestore integration or other database. [Mock client](src/lib/api/mockApiClient.ts#L57) · [State provider](src/features/store/AppStateContext.tsx#L51) · [i18n](src/lib/i18n/index.ts#L39) |
| AI and Google integration | `@google/genai` 2.32.0 is installed. No SDK import, model ID, credential loader, or Gemini call appears in application code. AI Studio metadata declares a server-side capability and requests camera access. No Google Cloud or Firebase deployment configuration is checked in. [Manifest](package.json#L13) · [AI Studio metadata](metadata.json) |
| Environment | `GEMINI_API_KEY` is reserved for future server calls, `APP_URL` is descriptive, and `FIREBASE_PROJECT_ID` is reserved. None of these three is read by the running application. Vite reads `DISABLE_HMR` when configuring its development server. No secret values are needed for the current build. [Environment template](.env.example) · [Vite configuration](vite.config.ts#L36) · [Ignore rules](.gitignore) |

## 3. Existing codebase structure

| Location | Responsibility |
|---|---|
| [Root manifest](package.json), [Vite config](vite.config.ts), [TypeScript config](tsconfig.json), [HTML](index.html), [AI Studio metadata](metadata.json), [Bun lock](bun.lock), [README](README.md) | SPA build, scripts, tooling, launch metadata and setup. The README calls the preparation flow simulated, but its “Phase 1 Scope (Implemented)” includes claims such as attachment support that need qualification. |
| [Entry point](src/main.tsx) and [router](src/App.tsx#L21) | Mount the app and providers. Routes are `/`, `/dashboard`, `/assistant`, `/services`, `/services/:id`, `/applications/:id`, `/documents`, `/reports/:id`, `/login`, `/register`, and `/settings`. Unknown paths redirect home. |
| [Pages](src/pages) and [components](src/components) | Public discovery and service content, workspace chrome, chat, seven-step preparation, report, vault, settings, account forms and reusable UI. Two JPEGs in [assets](src/assets/images) serve the landing page. |
| [Features](src/features), [libraries](src/lib), [types](src/types/index.ts) | State, simulated assistant and extractor, local API and retrieval, rule-based scoring and consistency, masking, localization and typed contracts. |
| [Mock services](src/data/mock/services.ts), [knowledge](src/data/mock/knowledge.ts), [seed state](src/data/mock/seedData.ts), [locales](src/locales) | Eight static service entries, six English knowledge chunks, seeded guest/profile, passport documents/report, driving-licence session and chat, plus three UI dictionaries. |
| [Existing test file](src/lib/validation/readinessEngine.test.ts) | Nine assertions-based tests. No package test script, browser test suite or checked-in CI workflow. |

## 4. Feature implementation matrix

“Verified” means the behavior was exercised at the scope stated. Code review alone supports “Implemented but not verified”. Demo functionality can run and still receive “Mock or hardcoded implementation”. The matrix splits broad features where the visual interaction and underlying capability differ.

| Feature | Status | Code evidence and verification |
|---|---|---|
| Landing page and dashboard | Implemented but not verified | Landing search navigates to `/services?q=`; dashboard reads sessions and reports from browser state and renders a readiness chart. Seeded content is present on first visit. [Landing](src/pages/LandingPage.tsx#L12) · [Dashboard](src/pages/DashboardPage.tsx#L16) · [Seeds](src/data/mock/seedData.ts#L166) |
| AI-powered citizen assistant | Mock or hardcoded implementation | Conversation UI calls a browser function that returns fixed templates and cards. No LLM call. [Assistant page](src/pages/AssistantPage.tsx#L61) · [Assistant implementation](src/features/assistant/mockAssistantService.ts#L72) |
| Live Gemini API integration | Not implemented | SDK and metadata are present. The active chat implementation directly calls a local TypeScript function and the document API calls the simulator. [Manifest](package.json#L13) · [Chat implementation](src/lib/api/mockApiClient.ts#L58) · [Analysis implementation](src/lib/api/mockApiClient.ts#L107) |
| Natural-language government questions | Partially implemented | Verified the exact passport question at function level. Substring routing and one remembered service ID support some phrasings. A timing follow-up repeats clarification. [Intent matcher](src/features/assistant/mockAssistantService.ts#L11) · [Chat context](src/features/store/AppStateContext.tsx#L261) |
| Government service discovery | Implemented but not verified | Search and category filters run against eight bundled services. Search matches names in three scripts, department and short description. Its placeholder advertises document search, but the filter omits requirement titles and types. [Explorer](src/pages/ServicesPage.tsx#L23) · [Filter](src/lib/api/mockApiClient.ts#L74) · [Catalogue](src/data/mock/services.ts) |
| Step-by-step application guidance | Mock or hardcoded implementation | Service details render authored procedure steps. The seven-step wizard handles preparation workflow. Passport chat starts with clarification and has no procedure-specific answer path. [Service details](src/pages/ServiceDetailPage.tsx#L14) · [Passport steps](src/data/mock/services.ts#L21) · [Wizard](src/pages/ApplicationWorkflowPage.tsx#L24) · [Assistant](src/features/assistant/mockAssistantService.ts#L174) |
| Required document checklists | Partially implemented | Conditional filtering is unit-tested. Requirements come from demo data, and the assistant and wizard use different filtering rules. Mandatory residence confirmation is unsupported by the reviewed official ordinary-passport list. [Rules](src/lib/validation/readinessEngine.ts#L18) · [Tests](src/lib/validation/readinessEngine.test.ts) · [Assistant checklist](src/features/assistant/mockAssistantService.ts#L128) · [Demo rule](src/data/mock/services.ts#L141) · [Department checklist](https://www.immigration.gov.lk/pages_e.php?id=8) |
| Document upload | Partially implemented | Vault and wizard accept browser files via picker, drag/drop or camera input, with validation and image blob previews. No upload endpoint or durable binary storage. [Uploader](src/components/documents/DocumentUploader.tsx#L35) · [File validation](src/lib/security/masking.ts#L44) |
| AI-powered document analysis | Mock or hardcoded implementation | Browser submits type and filename only. Static fields and filename-triggered warnings yield `isSimulated: true`. [Uploader call](src/components/documents/DocumentUploader.tsx#L57) · [Analyzer](src/features/document-analysis/mockDocumentAnalyzer.ts#L8) |
| Document completeness verification | Broken or incorrectly implemented | Analysis status trusts simulator output and can satisfy a requirement without checking which required fields were actually extracted. Matching by requirement ID also accepts the wrong type. [Readiness validation](src/lib/validation/readinessEngine.ts#L315) |
| Missing document identification | Fully implemented and verified | The engine enumerates unmatched mandatory items in the supplied checklist. Unit coverage and the seeded passport probe confirmed the narrow rule against provided inputs. Its outputs depend on the applicability rules and match correctness. [Missing requirements](src/lib/validation/readinessEngine.ts#L388) · [Tests](src/lib/validation/readinessEngine.test.ts) |
| Document readiness scoring | Broken or incorrectly implemented | Scores are computed from satisfied mandatory rows. A probe verified a pending mandatory item yields zero percent and a ready status when it is the only applicable item. Unanswered eligibility can exclude conditional requirements. [Pending branch](src/lib/validation/readinessEngine.ts#L333) · [Score and status](src/lib/validation/readinessEngine.ts#L374) |
| Personalized recommendations | Partially implemented | Readiness builds obtain, correct, confirm and next-step actions from report data. Chat uses templates and dashboard recommendations are a fixed service slice. [Action plan](src/lib/validation/readinessEngine.ts#L421) · [Dashboard recommendations](src/pages/DashboardPage.tsx#L238) |
| RAG-based government knowledge retrieval | Mock or hardcoded implementation | Working keyword ranker over six fixtures. Retrieved excerpts never go into a generation step. The passport probe returned an unrelated chunk. [Retriever](src/lib/rag/mockRagEngine.ts#L22) · [Corpus](src/data/mock/knowledge.ts) · [Assistant](src/features/assistant/mockAssistantService.ts#L85) |
| Official government source citations | Broken or incorrectly implemented | Links and verification badges display, but references are generally department homepages and are detached from individual claims. The exact question returned the driving-licence chunk and demonstration content alongside a passport reference. [Source UI](src/pages/AssistantPage.tsx#L248) · [Static references](src/data/mock/knowledge.ts) |
| Sinhala, Tamil and English | Partially implemented | Language selector, three dictionaries, selected localized names and replies, and some intent aliases. Wizard and many replies are English. All knowledge chunks are English and query tokenization removes Sinhala and Tamil characters. [Provider](src/lib/i18n/index.ts#L39) · [Locales](src/locales) · [English checklist reply](src/features/assistant/mockAssistantService.ts#L145) · [Retriever](src/lib/rag/mockRagEngine.ts#L22) |
| User authentication | Mock or hardcoded implementation | Account forms validate fields then set a local profile. Google button sets a demo identity. Routes have no auth guards and user switching preserves shared data. [Account forms](src/pages/AuthPages.tsx#L26) · [Profile mutation](src/features/store/AppStateContext.tsx#L119) · [Routes](src/App.tsx#L21) |
| User document and application history | Partially implemented | Browser-persisted sessions, document and chat records, and latest report. No per-user isolation or sync. Reassessment overwrites the report for a session. [Storage effects](src/features/store/AppStateContext.tsx#L82) · [Report update](src/features/store/AppStateContext.tsx#L217) |
| Responsive UI | Implemented but not verified | Responsive grids and breakpoint-controlled public/workspace navigation are present. Mobile interaction, touch behavior, overflow and assistive technology behavior were not verified. [Shell](src/components/layout/AppShell.tsx#L19) · [Workspace](src/components/layout/AppShell.tsx#L145) |
| Error handling and loading states | Partially implemented | Service skeletons, toasts, uploader progress and assistant sending state cover normal and expected validation paths. Async rejection paths lack reliable `finally` cleanup and storage writes have no graceful failure path. [Service loading](src/pages/ServicesPage.tsx#L31) · [Chat send](src/pages/AssistantPage.tsx#L61) · [Upload](src/components/documents/DocumentUploader.tsx#L47) · [Storage](src/features/store/AppStateContext.tsx#L82) |
| Data privacy and security | Partially implemented | Client-side masking, file metadata validation and simulated-use copy exist. Raw fields, prompts and filenames can persist in shared state. Consent starts enabled, and document deletion leaves reports behind. [Masking](src/lib/security/masking.ts) · [Default consent](src/data/mock/seedData.ts#L11) · [Persistence and deletion](src/features/store/AppStateContext.tsx#L82) |
| Chat attachment | UI only | Handler shows a success toast and submits a sentence containing the filename. File bytes and metadata required for analysis are never handed to an extractor. [Attachment handler](src/pages/AssistantPage.tsx#L80) |
| Cross-document comparisons | Partially implemented | Name, date of birth, NIC and address checks exist. Unit tests cover initials, legacy NIC equivalence and DOB mismatch. Confidence and multilingual normalization leave gaps. [Comparison rules](src/lib/validation/readinessEngine.ts#L125) · [Tests](src/lib/validation/readinessEngine.test.ts) |
| Report print and JSON export | Implemented but not verified | Generates JSON download with a blob and calls `window.print()`. Print CSS hides navigation elements. [Report](src/pages/ReportPage.tsx#L19) · [Print CSS](src/index.css#L42) |
| Theme, profile settings and demo reset | Implemented but not verified | Settings change local theme, profile, language and consent, clear documents and reload fixtures. [Settings](src/pages/SettingsPage.tsx#L11) · [State reset](src/features/store/AppStateContext.tsx#L308) |
| Synthetic samples and preloaded journey | Mock or hardcoded implementation | Clear/unclear buttons synthesize filenames and results without bytes. The restore action loads four passport fixtures with a deliberate gap. [Samples](src/components/documents/DocumentUploader.tsx#L91) · [Restore](src/pages/ApplicationWorkflowPage.tsx#L121) |
| Unofficial-readiness notice | Implemented but not verified | A shared warning and report flag frame results as preparation guidance. Some other UI says “verification” and should be aligned with this wording. [Notice](src/components/shared/UnofficialNotice.tsx) · [Report flags](src/lib/validation/readinessEngine.ts#L489) |

## 5. Currently working features

- **Verified with the existing tests:** identifier masking, metadata-only upload validation, basic text sanitation, conditional filtering, name/NIC/DOB comparison cases, missing-mandatory detection and basic passport intent/source return. These are function-level checks. [Existing tests](src/lib/validation/readinessEngine.test.ts)
- **Verified with additional read-only probes:** the specified question routes to `passport-new`, an explicit first-time/adult follow-up returns a checklist card, a renewal phrase switches service, and the seeded passport report computes four of five mandatory rows satisfied, 80%, “partially ready”. The result describes the fixture and includes the unsupported residence-certificate requirement. [Assistant](src/features/assistant/mockAssistantService.ts#L128) · [Seed assessment](src/data/mock/seedData.ts#L204)
- **Present in source with browser verification outstanding:** navigation, catalogue filtering, form interaction, wizard navigation, dashboard charts, vault previews, storage across page reload, and printing/export. The production build and TypeScript check confirm the import graph compiles. [Routes](src/App.tsx#L21) · [Report](src/pages/ReportPage.tsx#L13)

## 6. Mock or incomplete features

- Chat changes its phrasing and cards by keyword, language and active service. Guided steps, service descriptions, demo fee/time notes, and most references are authored constants. The service detail renders a static checklist while the wizard separately recalculates applicability. [Assistant](src/features/assistant/mockAssistantService.ts#L72) · [Catalogue](src/data/mock/services.ts) · [Wizard](src/pages/ApplicationWorkflowPage.tsx#L67)
- Real user-selected files and synthetic sample buttons converge on the same simulator. File content has no effect on the generated result. Progress bars represent local delays, and the attachment action sends text. [Uploader](src/components/documents/DocumentUploader.tsx#L35) · [Chat attachment](src/pages/AssistantPage.tsx#L80)
- The dashboard, vault, login, settings and reports sit over one browser-wide state. The demo forms do not establish identity, and latest reports can become stale when checklist inputs change. [State provider](src/features/store/AppStateContext.tsx#L64) · [Demo sign-in](src/pages/AuthPages.tsx#L26)

## 7. Missing features

- **Generative AI and production retrieval:** server-side Gemini calls, model and secret configuration, a maintained official source corpus, evidence-conditioned generation, claim-level citations and low-evidence abstention. [Mock API](src/lib/api/mockApiClient.ts#L57) · [Retriever](src/lib/rag/mockRagEngine.ts#L22)
- **Real readiness inputs:** byte-based extraction, validated structured output, schema-enforced required fields, conservative uncertainty handling and a truthful link from a new chat scenario to a clean assessment session. [Analyzer](src/features/document-analysis/mockDocumentAnalyzer.ts#L8) · [Readiness engine](src/lib/validation/readinessEngine.ts#L315) · [Passport route](src/pages/ServiceDetailPage.tsx#L35)
- **Operational and account capabilities:** API deployment, abuse controls, CI/browser regression checks, authenticated history, per-user authorization, backend retention/deletion and end-to-end trilingual coverage. These are absent from the inspected route graph and dependency/configuration set. A guest MVP can defer accounts/history. [Routes](src/App.tsx#L21) · [Manifest](package.json) · [State provider](src/features/store/AppStateContext.tsx#L51)
- **Official authentication or approval:** absent by design. The citizen-facing outcome should cover readability, completeness, possible inconsistencies and next actions. [Unofficial notice](src/components/shared/UnofficialNotice.tsx)

## 8. Current AI and RAG implementation

**Gemini connection, configured model and credentials.** There is no connection, model ID or model prompt. Installed packages, `GEMINI_API_KEY` in the example, and AI Studio capability metadata supply intent only. The app currently performs no key handling or Gemini traffic. Current answers are assembled at runtime from deterministic branches and strings, and all operations run in the browser. [Manifest](package.json#L13) · [Env template](.env.example) · [Metadata](metadata.json#L7) · [Assistant](src/features/assistant/mockAssistantService.ts#L72)

**Text flow.** The page trims the question and invokes the facade with text, selected language and at most an active service ID. The facade validates the payload. The service sanitizes it, matches substrings, runs lexical retrieval and assembles a template with optional cards. The state provider subsequently appends both messages and persists the conversation. The service uses no full conversation history or retrieved passage text to compose replies. Suggested prompts submit preset questions. [Page](src/pages/AssistantPage.tsx#L56) · [Context](src/features/store/AppStateContext.tsx#L261) · [Chat API](src/lib/api/mockApiClient.ts#L58) · [Assistant](src/features/assistant/mockAssistantService.ts#L72)

**Retrieval and grounding.** The browser ranker scores token and substring overlap plus a five-point same-service boost, keeps positive results and takes up to three. Service and language do not restrict the candidate set. “the” returned three unrelated chunks, Tamil passport text alone returned none, and the specified passport question returned `kb-passport-01`, `kb-passport-02`, `kb-dl-01`. The result's context flag is based on any hit and its missing-context notice is unused by the assistant. Verification labels and dates are literals. Deterministic templates limit free-form invention but can repeat unsupported content, attach unrelated sources, default readiness requests to the first service or miss relevant context. [Ranker](src/lib/rag/mockRagEngine.ts#L22) · [Corpus](src/data/mock/knowledge.ts) · [Fallback and citation selection](src/features/assistant/mockAssistantService.ts#L85)

**Documents and privacy.** No file bytes enter model or OCR processing. The simulator invents fields, confidence and quality based on type, filename and flags. Browser-only operation limits external disclosure in current processing, but raw chat, raw stored field values, filenames and reports remain visible to scripts with origin access and other users of the same browser profile. The page also loads external fonts and offers links to government sites. No network capture was obtained. [Simulator](src/features/document-analysis/mockDocumentAnalyzer.ts#L8) · [Storage](src/features/store/AppStateContext.tsx#L82) · [Fonts](index.html#L12)

## 9. Architecture diagrams

### Current system architecture

```mermaid
flowchart LR
    U[Citizen] --> SPA[Vite React SPA and BrowserRouter]
    SPA --> State[React Context]
    State <--> LS[(Browser localStorage)]
    SPA --> Client[In-process mock API]
    State --> Client
    State --> Rules[Readiness and consistency rules]
    Client --> Fixtures[Bundled service and knowledge fixtures]
    Client --> Mock[Template assistant and simulated extractor]
    SPA --> Preview[Browser image blob preview]
    SPA -. user opens source link .-> Gov[Government sites]
```

Vite serves and bundles assets. The browser owns business logic and mutable state. There is no client/server trust boundary, central database, government API connection or model call in the current code. [Vite](vite.config.ts) · [Routes](src/App.tsx) · [State](src/features/store/AppStateContext.tsx) · [Mock API](src/lib/api/mockApiClient.ts)

### Current AI workflow

```mermaid
flowchart TD
    Q[Question and optional active service ID] --> V[Local Zod validation and text cleanup]
    V --> K[Substring-based service detection]
    K --> R[Rank six static knowledge chunks]
    K --> T[Select fixed response and card]
    R --> C[Attach ranked references or static service links]
    T --> UI[Render and persist chat]
    C --> UI
    F[Selected file] --> M[Validate MIME, extension and size]
    M --> S[Filename and selected type enter simulator]
    M --> I[Image blob preview stays in browser]
    S --> D[Synthetic fields and warnings]
    D --> E[Local checklist and scoring rules]
    E --> P[Unofficial readiness report]
```

### Recommended MVP system architecture

```mermaid
flowchart LR
    U[Guest browser] --> H[Firebase Hosting HTTPS]
    H --> SPA[Existing Vite SPA and route fallback]
    H -->|API rewrite| API[Cloud Run Express API]
    API --> K[(Versioned reviewed passport corpus and rules)]
    API --> SM[Secret Manager]
    API --> G[Gemini text and inline multimodal]
    API --> L[Request counts, latency and error categories]
    SPA --> S[Session memory and expiring previews]
```

Use Firebase Hosting for static assets and place the `/api/**` Cloud Run rewrite before the SPA fallback. Reuse Express and Zod. Run a request-based Cloud Run service with minimum instances zero, bounded instance count, provider quota and request limits. Treat budget alerts as monitoring. Keep trace logs to request IDs, durations and sanitized errors. Use a same-origin API, a scoped Secret Manager secret and a dedicated service account. Curated versioned JSON makes retrieval reproducible without operating a database or index service. Static content can be cached and lazy-loading the assistant, chart and workflow will reduce initial JS. Measure cold start and model latency during rehearsal. [Hosting rewrites](https://firebase.google.com/docs/hosting/full-config) · [Cloud Run scaling](https://docs.cloud.google.com/run/docs/configuring/min-instances) · [Secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets)

### Recommended AI workflow

```mermaid
flowchart TD
    Q[Question, language and explicit scenario] --> S[Validate and minimize input]
    S --> R[Retrieve reviewed passages for supported scenario]
    R --> E{Relevant evidence available}
    E -->|No| F[Ask clarification or show official handoff]
    E -->|Yes| G[Gemini explains retrieved guidance]
    R --> K[Deterministic checklist and source IDs]
    G --> V[Validate output and resolve allowed citation IDs]
    V --> H[Render guidance or reviewed fallback]
    K --> H
    D[Synthetic file and explicit consent] --> U[Server checks bytes, type and limits]
    U --> M[Gemini extracts fields using required schema]
    M --> J[Validate output and flag uncertain fields]
    J --> P[Deterministic completeness and readiness rules]
    P --> N[Masked findings, score and next action]
```

Keep assistance and extraction endpoints separate. For assistance, pass only the question, scenario and reviewed, eligible excerpts. Treat excerpts and user input as data. Assemble factual claims from approved rule text, use model output for explanation, and resolve citation IDs on the server. Test each claim against its passage and use the reviewed fallback when evidence or a valid response is missing. For extraction, provide an explicit allowed field schema and represent missing or unclear values as unknown. Block readiness for unknown mandatory fields. Use model confidence as a cue for citizen review. [Structured outputs](https://aistudio.google.com/docs/structured-output) · [Inline documents](https://aistudio.google.com/docs/document-processing)

For a controlled adult demo, evaluate `gemini-3.1-flash-lite` as the initial configurable text/image/PDF model. Benchmark against synthetic fixtures before pinning it. Cap file size and page count, use inline requests, and keep file bytes and identity values out of app persistence. Restrict test prompts and files to synthetic or public information. Google's unpaid terms prohibit submitting personal or sensitive information. Paid Developer API terms describe limited provider logging, and age restrictions matter for a public service that could reach minors. Review those terms and the provider configuration before any public or real-document rollout. [Flash-Lite model](https://aistudio.google.com/docs/models/gemini-3.1-flash-lite) · [Pricing](https://ai.google.dev/gemini-api/docs/pricing/) · [Developer API terms](https://aistudio.google.com/docs/terms)

## 10. Passport use-case evaluation

| Step | Current outcome for “I need to get a passport. How do I do that?” |
|---|---|
| 1. Understand the request | **Works narrowly.** The `passport` substring triggers a templated response. The function probe confirmed a clarification card and no procedural answer on the initial turn. [Intent and response](src/features/assistant/mockAssistantService.ts#L19) |
| 2. Identify the service | **Works for this phrasing.** Picks `passport-new`, then offers first-time adult, minor and renewal choices. The explicit renewal phrase maps to the separate renewal record. [Intent branches](src/features/assistant/mockAssistantService.ts#L11) · [Clarification card](src/features/assistant/mockAssistantService.ts#L183) |
| 3. Retrieve trusted information | **Simulated and incorrect in this case.** Two passport chunks and a driving-licence chunk are returned from local fixtures. One passport chunk is explicitly marked demonstration data. [Ranker](src/lib/rag/mockRagEngine.ts#L22) · [Knowledge](src/data/mock/knowledge.ts#L5) |
| 4. Explain the procedure | **Static only.** The assistant gives an overview and asks for clarification. Service details offer a separate hardcoded procedure. A timing follow-up reopens the clarification in the probe. [Assistant](src/features/assistant/mockAssistantService.ts#L174) · [Procedure data](src/data/mock/services.ts#L21) |
| 5. Generate checklist | **Simulated.** An adult follow-up renders a fixture-derived checklist. The published ordinary-passport list includes original birth certificate and NIC with copies and studio acknowledgment, with additional conditions for cases such as name after marriage. The fixture adds a mandatory GN residence confirmation. Cross-check channel-specific rules before using any checklist for citizen guidance. [Chat checklist](src/features/assistant/mockAssistantService.ts#L128) · [Fixtures](src/data/mock/services.ts#L94) · [Issue of passports](https://www.immigration.gov.lk/pages_e.php?id=8) · [Local online instructions](https://www.immigration.gov.lk/content/files/guidelines/Instructions%20for%20Online%20TD%20-%20Local%20Applicants%20-english_3.pdf) |
| 6. Upload available documents | **Browser selection exists.** The passport CTA enters `app-passport-demo` regardless of chat answers and starts from seeded documents. Wizard/vault accept browser files. Chat attachments use filenames alone. [CTA](src/features/assistant/mockAssistantService.ts#L203) · [Seeds](src/data/mock/seedData.ts#L166) · [Uploader](src/components/documents/DocumentUploader.tsx#L35) · [Attachment](src/pages/AssistantPage.tsx#L80) |
| 7. Analyze documents | **Simulated.** Empty image content with valid metadata would receive the same analysis as a genuine scan under the same filename and type. The function is blind to bytes. [Payload](src/components/documents/DocumentUploader.tsx#L57) · [Simulator](src/features/document-analysis/mockDocumentAnalyzer.ts#L8) |
| 8. Identify missing or incomplete information | **Mixed.** Absent mandatory items are counted. Field completeness and warnings consume fixture-derived results. The mandatory GN gap is misleading and wrong-type matching can distort the assessment. [Requirements](src/data/mock/services.ts#L141) · [Matching](src/lib/validation/readinessEngine.ts#L315) |
| 9. Calculate readiness | **Computed on demo inputs, with a verified false-ready edge case.** The seeded score is 80% with a partially-ready status. The separate pending-document probe yielded a ready status at 0%. [Seed report](src/data/mock/seedData.ts#L204) · [Score rules](src/lib/validation/readinessEngine.ts#L374) |
| 10. Explain next action | **Rule-based with demo inputs.** The wizard and report render an action plan, including obtaining missing documents and checking possible mismatches. Effective guidance depends on correcting the source rules and evidence handling. [Action rules](src/lib/validation/readinessEngine.ts#L421) · [Report](src/pages/ReportPage.tsx) |

## 11. Project completion percentage

Estimates are against the **single-service, adult guest, synthetic-file MVP** proposed here, with a defensible source-linked report. Each area is assessed against its essential outcomes. Credit goes to tested or directly exercised capabilities and reusable, reachable implementation. Source-inspected but unexercised behavior earns partial credit. Mock behavior earns credit only for reusable scaffolding, and a visual control earns no credit for the underlying integration. Missing implementation earns zero for that capability. Weights emphasize the evidence, AI and document pipeline over the number of screens.

| Area | Weight | Complete | Evidence behind estimate |
|---|---:|---:|---|
| Frontend | 18% | 70% | Existing journey and components are substantial. Correct scenario handoff, localization, failure states and browser verification remain. |
| Backend | 10% | 10% | Reusable contracts and local schemas. No HTTP API, runtime policies or telemetry. |
| Gemini integration | 12% | 0% | No model configuration or call. |
| RAG implementation | 12% | 15% | Retrieval prototype and chunk contracts. No reviewed production corpus, grounding or citation validation. |
| Document processing | 15% | 20% | Local selection, metadata validation and reusable reporting. No extraction plus material scoring defects. |
| Government service knowledge base | 13% | 20% | Structured catalogue and browsable references. The target passport checklist needs source review and correction. |
| Security and privacy | 10% | 15% | Masking and browser-only processing are useful. Consent, storage and API controls are missing or insufficient. |
| Testing | 5% | 30% | Nine passing unit tests. No browser or integrated AI coverage and readiness regressions are untested. |
| Deployment readiness | 5% | 20% | Production build works with the installed set. Clean reproducibility, asset portability, hosting and live smoke checks remain. |
| **Overall MVP** | **100%** | **25%** | Weighted sum is **25.0%**. This is an engineering estimate rather than measured delivery progress. |

## 12. Technical and security issues

### Checks run

| Check | Result |
|---|---|
| `npm run lint` | **Pass.** This script invokes `tsc --noEmit` with strict config. No standalone lint configuration or script was found. Build resolution also found no broken imports. [Scripts](package.json#L6) · [TypeScript config](tsconfig.json) |
| `npm run build -- --outDir <temporary-directory> --emptyOutDir` | **Pass** with Vite 8.4.1 and Node 24.15.0. Main JS was approximately 1,053 kB minified and 303 kB gzip. CSS was 38 kB. Vite warned about the bundle size and native-loader compatibility of `__dirname`. Temporary output lacked the two landing JPEGs because the close hook targets fixed `dist`. The pre-existing ignored `dist` was visible to that hook. [Vite plugin](vite.config.ts#L12) · [Landing](src/pages/LandingPage.tsx) |
| Alternate Vite runner loader | **Failed** with `ReferenceError: __dirname is not defined`. Default loader passed, so the failure is specific to the alternate loader. [Config](vite.config.ts#L18) |
| Local tsx entry point | Offline execution of the local tsx test command failed during startup with Windows `uv_os_get_passwd` returning `ENOMEM`. No installation was attempted. [README test instructions](README.md#L24) |
| `bun test src/lib/validation/readinessEngine.test.ts` | **9 pass, 0 fail** with installed Bun 1.3.5. Read-only Bun probes also reproduced wrong citations, missing context behavior, the seeded score and the pending-document bug. [Test file](src/lib/validation/readinessEngine.test.ts) |
| Browser runtime and mobile smoke | Headless Chrome exited during startup with Windows profile/encryption diagnostics. No DOM capture was obtained. Browser behavior, responsiveness, camera and printing remain unverified. |
| Dependencies and secret signatures | `npm ls --depth=0` completed without missing direct dependencies. No matching Google API key or common private-key marker was observed in the scoped source/history signature scan or freshly generated JS. This was a pattern scan, without a complete credential or dependency advisory audit. No real documents, Gemini calls, cloud deployment, dependency installation or clean-host build were performed. |

### Findings

| Priority | Finding and impact | Evidence |
|---|---|---|
| P0 | **Incorrect readiness decision.** Pending mandatory rows evade the final status checks. When the denominator is zero the engine defaults to 100%. Required eligibility questions can be bypassed, unknown answers discard conditioned rows, and the assistant's age-only filter diverges from full wizard applicability. Require all mandatory evidence and explicit eligibility before any ready outcome. | [Applicability](src/lib/validation/readinessEngine.ts#L18) · [Final decision](src/lib/validation/readinessEngine.ts#L374) · [Step controls](src/pages/ApplicationWorkflowPage.tsx#L170) · [Assistant filter](src/features/assistant/mockAssistantService.ts#L128) |
| P0 | **False document matches and inconsistent status.** `requirementId OR documentType` can select the wrong document or reuse one for multiple rows. Compact uploader initializes type once, so changing the target selector while it stays mounted can send the previous type with the new requirement ID. Extraction and score logic do not establish required fields or adequately use uncertainty. | [Uploader state](src/components/documents/DocumentUploader.tsx#L28) · [Requirement selector](src/pages/ApplicationWorkflowPage.tsx#L366) · [Matching](src/lib/validation/readinessEngine.ts#L315) |
| P0 | **Unsupported mandatory rule and unrelated citations.** The sample treats residence confirmation as universally required. Retrieval can return another service's chunks and template content is detached from evidence. | [Demo rule](src/data/mock/services.ts#L141) · [Retriever](src/lib/rag/mockRagEngine.ts#L22) · [Department list](https://www.immigration.gov.lk/pages_e.php?id=8) |
| P0 | **Shared plaintext browser data and weak consent.** Raw fields, chat, report details and filenames persist. Account switching and sign-out do not isolate them. Seeded consent starts true, and the chat attachment bypasses the uploader's consent and file checks while writing the filename to chat. This is a privacy exposure on shared devices even with browser-only processing. | [State](src/features/store/AppStateContext.tsx#L82) · [Demo identity](src/features/store/AppStateContext.tsx#L119) · [Consent seed](src/data/mock/seedData.ts#L11) · [Attachment](src/pages/AssistantPage.tsx#L80) |
| P0 | **Wrong or stale journey state.** The passport CTA reuses a prepopulated session and does not transfer chat answers. Unknown session and report IDs fall back to the first available record. File replacement retains stale session document IDs. Delete/clear and eligibility edits leave the latest report untouched. Stored blob URLs do not reconstruct after reload and the uploader never revokes them. Vault records have no normal path into an active checklist. | [Start action](src/pages/ServiceDetailPage.tsx#L35) · [Session fallback](src/pages/ApplicationWorkflowPage.tsx#L50) · [Report fallback](src/pages/ReportPage.tsx#L17) · [State mutations](src/features/store/AppStateContext.tsx#L172) · [Preview](src/components/documents/DocumentUploader.tsx#L50) · [Vault](src/pages/DocumentsPage.tsx#L36) |
| P0 | **Asset and deployment portability.** Landing references root-relative source assets. The copy hook ignores `outDir`, assumes root hosting and uses `__dirname`. Choose one lockfile and portable scripts before CI. `clean` uses Unix `rm -rf` and was intentionally not executed. `BrowserRouter` needs a host rewrite for direct URLs. | [Build config](vite.config.ts#L12) · [Scripts](package.json#L6) · [Bun lock](bun.lock#L24) · [Routes](src/App.tsx#L20) |
| P1 | **Incomplete asynchronous recovery.** Chat and uploader flags can stay busy after unexpected rejection. Storage reads accept parsed objects without checking shape and write failures are uncaught. Listings and detail fetches handle expected results but lack a rejection path. Add bounded requests and clear retries when real APIs are wired. | [Chat send](src/pages/AssistantPage.tsx#L61) · [Upload flow](src/components/documents/DocumentUploader.tsx#L35) · [Storage](src/features/store/AppStateContext.tsx#L53) · [Listing](src/pages/ServicesPage.tsx#L31) · [Detail](src/pages/ServiceDetailPage.tsx#L22) |
| P1 | **Consistency rules are too confident for multilingual data.** Confidence is collected but does not gate comparison. Address normalization strips non-ASCII characters and compares via substring. Low-confidence or missing data should reach manual review and optional differences should be handled explicitly. | [Field comparisons](src/lib/validation/readinessEngine.ts#L125) · [Address normalization](src/lib/validation/readinessEngine.ts#L246) |
| P1 | **Duplicated logic and unused pieces.** Wizard and engine match documents separately. Analyzer and engine derive status separately. Assistant and wizard independently filter checklists. Mock API wrappers for compare/assess/query, the store's `replaceDocument` method, and the `Textarea` export have no production callers in the tree. `motion`, `dotenv`, direct `autoprefixer`, direct `esbuild` and Express/types show no direct runtime application usage. Verify tooling requirements before removing direct build dependencies. Keep Express/types and GenAI if used by P0. | [Wizard matching](src/pages/ApplicationWorkflowPage.tsx#L301) · [Engine matching](src/lib/validation/readinessEngine.ts#L315) · [Analyzer status](src/features/document-analysis/mockDocumentAnalyzer.ts#L144) · [Mock API wrappers](src/lib/api/mockApiClient.ts#L122) · [Store](src/features/store/AppStateContext.tsx#L198) · [Primitives](src/components/ui/primitives.tsx#L20) · [Manifest](package.json#L13) |
| P1 | **Misleading copy and contact points.** Public copy says fields are extracted and the chat button reports a successful attachment even though the live path simulates analysis. Audit “verification” labels, update the README's scope and test command, and make synthetic-only demo states explicit at the interaction point. | [Landing copy](src/locales/en.json#L26) · [Chat attachment](src/pages/AssistantPage.tsx#L80) · [README](README.md#L7) |

## 13. Prioritized implementation roadmap

Estimates are person-hours. Paths without links are proposed. The P0 scope is one reviewed in-country channel for first-time ordinary passports, restricted to an adult applicant and controlled use of synthetic documents. Use the existing Vite interface, guest session and deterministic readiness rules. Exclude other services, renewal, minor and exceptional passport cases, real documents, user accounts, a persistent vault, vector infrastructure and end-to-end trilingual coverage from the initial demo. Route those cases to the department's reviewed information where applicable. Publish the demo in English and only claim localized coverage for flows that were reviewed in that language.

### P0 — Essential for a functional hackathon MVP

| Task / why | Relevant files and approach | Required dependencies / predecessors | Effort | Acceptance criteria |
|---|---|---|---:|---|
| **P0.1 Curate the passport scope and sources.** Correct the unsupported mandatory requirement and align procedure, rules and references. | [Services](src/data/mock/services.ts), [knowledge](src/data/mock/knowledge.ts), proposed server-side corpus. Choose one channel and write reviewed step and requirement records with stable rule and passage IDs, official URL and section, review date and applicability. Separate originals/copies citizens check manually from supported electronic evidence. | Department guidance, form instructions and a named reviewer. No code dependency. | 4–6 h | Every mandatory row and procedural step resolves to a reviewed official passage. No unsupported residence-certificate requirement. Channel and applicant scope explicit. [Department checklist](https://www.immigration.gov.lk/pages_e.php?id=8) · [Form instructions](https://www.immigration.gov.lk/content/files/applications/instructions_english_td.pdf) |
| **P0.2 Create a limited server API and privacy boundary.** Model calls need runtime controls and an explicit development/demo contract. | [Mock facade](src/lib/api/mockApiClient.ts), [manifest](package.json), [env template](.env.example), proposed `server/`. Add Express routes with Zod schemas, request/body limits, bounded timeouts, error codes, rate controls, privacy-safe logs, and a server-only GenAI adapter. Gate document analysis to the controlled demo, use synthetic test files and keep evidence in session memory. | Existing Express, Zod and GenAI SDK. Cloud project, enabled provider quota, scoped Gemini credential and Secret Manager. Can start alongside P0.1. | 5–8 h | Browser bundle has no Gemini credentials. Missing config, oversized requests, timeouts and throttling return bounded errors. Raw prompts, bytes and identity values do not enter logs/persistence. |
| **P0.3 Deliver source-grounded chat and correct handoff.** Answer the actual passport question and carry the chosen scenario forward. | [Assistant page](src/pages/AssistantPage.tsx), [assistant service](src/features/assistant/mockAssistantService.ts), [retriever](src/lib/rag/mockRagEngine.ts), [state](src/features/store/AppStateContext.tsx). Filter reviewed passages by service and channel, ask one structured clarification, call Gemini with those excerpts, resolve citation IDs on the server, and create a clean session from answers. Use official handoff on unsupported cases. | P0.1, P0.2, reviewed source fixtures and prompt/schema checks. | 6–9 h | Exact question leads to the scoped procedure and linked checklist. Citation IDs resolve to the applicable passages. A short follow-up keeps context. No suitable evidence yields a clarification or official link. New session begins with no preloaded evidence. |
| **P0.4 Analyze synthetic files and correct deterministic scoring.** Produce readiness from file contents and applicable rules. | [Uploader](src/components/documents/DocumentUploader.tsx), [workflow](src/pages/ApplicationWorkflowPage.tsx), [analyzer](src/features/document-analysis/mockDocumentAnalyzer.ts), [engine](src/lib/validation/readinessEngine.ts), [report](src/pages/ReportPage.tsx). Accept small JPG/PNG and only add PDF if time permits. Enforce byte checks and explicit consent, pass inline data, validate relevant fields, require manual review for uncertainty, remove attachment shortcuts and prevent stale reports after edits/deletion. Use one canonical match rule, confirmed mandatory evidence and manual confirmations. | P0.1, P0.2. P0.3 needed for final journey integration. Synthetic clear, incomplete and mismatched images plus provider access. | 10–15 h | Renaming a fixture does not change extraction. Missing, mismatched, wrong-type, pending and malformed evidence cannot yield ready. A corrected case updates the report. Raw files are discarded after analysis and previews are revoked. Report copy consistently describes unofficial readiness. |
| **P0.5 Package, test and rehearse.** Verify the journey under real demo conditions. | [Vite config](vite.config.ts), [manifest](package.json), [README](README.md), [existing tests](src/lib/validation/readinessEngine.test.ts), proposed hosting/CI config. Fix asset imports and routes, settle the lockfile, add repeatable automated and browser checks, test serving both deep links and API, and rehearse success and timeout/fallback paths. | P0.1–P0.4 for sign-off. Firebase CLI, Cloud Run access, supported Node version, existing test runner and browser tooling. | 6–9 h | Clean-checkout type-check/build/test pass. Deep links load, mobile flow works, exact question and three fixture outcomes are verified through the UI, errors recover and no document fields persist after a new session. Fallback presentation clearly identifies unavailable live processing. |

### P1 — Important improvements

| Task / why | Relevant files and approach | Required dependencies / predecessors | Effort | Acceptance criteria |
|---|---|---|---:|---|
| **P1.1 Complete Sinhala and Tamil for the passport journey.** Improve accessibility and reduce translation errors. | [Locales](src/locales), [provider](src/lib/i18n/index.ts), [assistant](src/pages/AssistantPage.tsx), [workflow](src/pages/ApplicationWorkflowPage.tsx). Translate prompts, labels, guidance and errors, use Unicode-aware matching with reviewed aliases, and preserve names as shown in documents. | P0.1/P0.3/P0.4, native-language reviewers and translated official material where available. | 8–14 h | Same scenario produces equivalent requirements in all three languages, including supporting links, error handling and mobile rendering. |
| **P1.2 Harden readiness and feedback.** Reduce uncertain matches and make corrections practical. | [Comparison engine](src/lib/validation/readinessEngine.ts), [wizard](src/pages/ApplicationWorkflowPage.tsx), [report](src/pages/ReportPage.tsx). Normalize Unicode safely, add confirmation for low-confidence fields, test optional rows and report invalidation, and add keyboard/focus and accessible status handling. | P0.4/P0.5, representative synthetic edge cases and browser checks. | 6–10 h | Regression suite covers low-confidence evidence, alternate scripts, nonblocking optional rows and report freshness. Users can review flagged fields with keyboard navigation. |
| **P1.3 Improve public-facing reliability and documentation.** Reduce startup cost and make failures diagnosable. | [Routes](src/App.tsx), [manifest](package.json), [README](README.md), proposed server. Lazy-load heavy routes, trim confirmed unused dependencies, add CI and operational checks for citation links, provider quotas and user-facing error recovery. | P0.2/P0.5, CI runner and cloud access. | 4–7 h | Deep-link and API smoke runs are repeatable, shared logs contain sanitized events, and initial route bundle and loading times are measured before/after. |

### P2 — Optional enhancements

| Task / why | Relevant files and approach | Required dependencies / predecessors | Effort | Acceptance criteria |
|---|---|---|---:|---|
| **P2.1 Add one adjacent, reviewed route.** Expand coverage only after the first journey works. | [Service data](src/data/mock/services.ts), [retrieval](src/lib/rag/mockRagEngine.ts), proposed corpus. Add a renewal or other service with its own rules and official source review. | P0.1–P0.5, official corpus and dedicated fixtures. | 6–10 h | New case has its own source-linked checklist and tests show no cross-service citations or document leakage. |
| **P2.2 Add optional masked report export and dashboard refinements.** Give attendees a usable take-away. | [Report](src/pages/ReportPage.tsx), [dashboard](src/pages/DashboardPage.tsx), [styles](src/index.css). Export an explicit allowlist of result fields and align the dashboard with current session state. | P0.4/P0.5; existing browser print/download APIs. | 3–5 h | Export omits raw identity fields and filenames, and contains date, scenario, mandatory-item counts and official references. |

### P3 — Post-hackathon development

| Task / why | Relevant files and approach | Required dependencies / predecessors | Effort | Acceptance criteria |
|---|---|---|---:|---|
| **P3.1 Design real-data governance and optional authenticated history.** Protect real citizen records and define accountability. | [Auth](src/pages/AuthPages.tsx), [state](src/features/store/AppStateContext.tsx), [settings](src/pages/SettingsPage.tsx), proposed server. Review provider terms and real-data handling requirements, establish retention/deletion, and if justified add Firebase Auth and per-user Firestore metadata with verified tokens and tests. Evaluate separate storage only for a validated need. | P0 privacy boundary, governance owner and legal/privacy review, provider configuration, Auth/Firestore if adopted. | 20–40 h engineering, plus review lead time | Isolation and deletion tested. A user can see and delete only their own data. Operational, privacy and data-handling approvals are documented before public collection. |
| **P3.2 Build a maintained knowledge platform.** Scale source updates as catalogue grows. | [Knowledge data](src/data/mock/knowledge.ts), [retrieval interface](src/lib/rag/mockRagEngine.ts), proposed server corpus tools. Add source registry, versioned updates, content-change review and retrieval evaluation. Evaluate hybrid/vector retrieval when the corpus or quality measurements justify it. | P0.1/P0.3/P2.1, source ownership and evaluation dataset. Storage/index services only if justified. | 16–32 h | Source changes are identified, reviewed and versioned. Outdated or conflicting guidance can be withheld. Retrieval evaluation records source accuracy across supported cases. |

## 14. Estimated remaining development effort

| Scope | Estimate |
|---|---:|
| P0 functional synthetic-data demo | **31–47 person-hours** |
| P1 improvements | 18–31 person-hours |
| P2 enhancements | 9–15 person-hours |
| P3 engineering | 36–72 person-hours, plus external review time |

P0 assumes one channel, one adult applicant scenario, English, an available reviewer, enabled cloud quota and a small labeled synthetic set. It covers image analysis, with PDF and broader file handling as stretch scope. For a two-person team, run source curation and API setup together, then split chat and document/scoring work. Reserve shared time for final integration and a live rehearsal. Cloud account setup, source conflicts or weak fixture extraction can extend the schedule.

## 15. Recommended next five development tasks

1. Select the passport channel, review the official source sections, and replace the demonstration checklist with versioned rules and citations.
2. Set up the thin Cloud Run API and server-only Gemini adapter with request limits, synthetic-only demo policy and sanitized errors.
3. Build evidence-grounded chat that answers the passport question and opens a clean session with the confirmed scenario.
4. Connect synthetic file bytes to structured extraction, fix matching and readiness gates, and generate an unofficial report from confirmed evidence.
5. Verify the whole flow in-browser, including a missing item, an unclear scan, a corrected resubmission, and a provider timeout. Rehearse the hosted demo with deep links and mobile layout.

## 16. Hackathon demo readiness assessment

**Suitable for a clearly labeled local prototype walkthrough, subject to a browser rehearsal.** The seeded workflow can illustrate the intended preparation experience. Browser execution was not independently confirmed in this audit. The preloaded 80% result and example data should be described as simulation, with the residence-certificate example avoided as citizen advice.

**Live-demo gate.** A fresh guest session must answer the exact passport question with reviewed official citations, preserve the confirmed scenario, accept and inspect synthetic evidence, show a missing or unclear requirement, update the result after correction, and explain the next official step. Exercise the same flow on a mobile viewport and force a provider error to verify recovery or reviewed fallback. Public real-document use requires the separate privacy and governance work in P3.
