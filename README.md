# CivicReady

CivicReady helps people prepare for selected Sri Lankan government services. It links to official evidence, checks fictional documents with Gemini and computes an unofficial readiness report. The responsible department determines authenticity, eligibility, acceptance and approval.

| Supported guide | Scope |
|---|---|
| First-time ordinary passport | Adult, in-country in-person preparation |
| Certified birth certificate copy | Paper Form B 63 route for an existing Sri Lankan birth registration. The guide also links to official e-BMD instructions. |
| First-time light-vehicle driving licence | Computerized DMT office, with the NIC identity-evidence route |

The catalogue lists supported scopes. Passport renewal, new or replacement NICs, police clearance, driving licence renewal and other channels are outside the active workflows.

## Local setup

Use Node.js 24, npm and Bun for the test runner.

```bash
npm ci
npm run dev
```

Create a local `.env` from [.env.example](.env.example) if needed and set `GEMINI_API_KEY` for live assistance. The development server serves the UI at `http://127.0.0.1:3000` and proxies `/api` to the loopback backend on port 3001 by default. Restart `npm run dev` after backend changes. The API and public catalogue start without a key. Model-dependent requests then return a configuration error.

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Server-only Gemini Developer API key or comma-separated list. |
| `GEMINI_DOCUMENT_API_KEY` | Optional key or list for image and document extraction. Defaults to `GEMINI_API_KEY`. |
| `GEMINI_VOICE_API_KEY` | Optional key or list for speech-to-text and text-to-speech. Defaults to `GEMINI_API_KEY`. |
| `GEMINI_MODEL` | Text model, defaults to `gemini-3.1-flash-lite`. |
| `GEMINI_DOCUMENT_MODEL` | Optional multimodal override. Defaults to the text model. |
| `PORT` | API port, set to 3001 by default locally and injected by Cloud Run. |
| `ENABLE_SYNTHETIC_ANALYSIS` | Upload gate. The loopback dev launcher defaults to enabled, and production defaults to disabled. |

For multiple keys, use `GEMINI_API_KEY=your_first_key,your_second_key` in `.env` and restart the server. The server rotates the starting key and tries the next available key when Gemini times out, returns an empty or unusable response, hits a quota, or encounters a credential or service error.

The default model supports text and inline multimodal inputs, including PDF. Check your project's access and limits with the optional live smoke. [Model documentation](https://aistudio.google.com/docs/models/gemini-3.1-flash-lite) · [Pricing and free tier](https://aistudio.google.com/docs/pricing)

## Architecture

```mermaid
flowchart LR
    U[Vite and React browser] --> A[Express and Zod API]
    A --> R[Service and channel filter]
    R --> E[Registry and reviewed government passages]
    E --> M[Gemini structured answer]
    M --> C[Server-resolved official citations]
    C --> U
    A --> V[File size and signature validation]
    V --> G[Gemini inline extraction]
    G --> S[Temporary evidence scoped to guest session]
    S --> D[Deterministic readiness and consistency rules]
    D --> U
```

The knowledge base is manually curated. The [service registry](src/data/services/registry.ts) drives service discovery, intent, source-linked procedures, checklists and extraction profiles. The ranker scores Unicode tokens within the identified service, weights rarer terms, and includes procedure context for general questions. Gemini receives bounded conversation context and relevant passages. Zod checks the returned claims, and the API resolves citation IDs against retrieved evidence. Ambiguous or unsupported requests get a clarification. Provider failures receive actionable errors without substitute AI content.

Document analysis receives validated PDF, JPEG or PNG bytes up to 4 MiB. Extraction is limited to the selected checklist fields and can report uncertainty. The API counts passed applicable mandatory items over total applicable mandatory items. Pending, missing, incomplete, unreadable, and unresolved conditional requirements prevent a ready status. Potential inconsistencies can block readiness even with 100% mandatory field coverage. A zero denominator produces 0%. Readiness covers digital preparation checks. Bring any required originals and copies specified by the department.

## API

| Method and route | Input and output |
|---|---|
| `GET /api/health` | Service and configuration flags. |
| `GET /api/services`, `GET /api/services/:id` | Supported service catalogue or specific guide. |
| `GET /api/services/:id/checklist` | Optional answers keyed by the service’s `eligibilityQuestions`. Returns applicable rows and unresolved questions. |
| `POST /api/chat` | JSON `message`, optional `language` (en/si/ta), optional `serviceId` and up to six history turns. Omitting language detects the question script. |
| `POST /api/documents/analyze` | Raw PDF/JPEG/PNG with matching Content-Type. Query parameters `sessionId` (UUID), `serviceId`, `requirementId` and `syntheticConsent=yes`. Returns masked findings and an evidence ID. |
| `DELETE /api/documents/:id` | Deletes evidence with the matching `sessionId` query parameter. |
| `POST /api/readiness/assess` | JSON `sessionId`, `serviceId`, `answers` and `evidenceIds`. Only evidence issued for the same session and service can count. |

Successful responses use `{ ok: true, data }` where applicable. Errors use `{ ok: false, error: { code, message } }`.

## Knowledge base maintenance

Add a reviewed definition to the [registry](src/data/services/registry.ts) following the [passport](src/data/passport.ts) or [civil and driving](src/data/services/civilServices.ts) examples. Assign unique requirement IDs, link every requirement and step to a source, declare the document class and fields, and add a plain synthetic sample. Test service isolation, applicability, and an unsupported variant. Direct access to some official pages through the audit tool was inconsistent. The indexed department material is supplemented by linked forms or related official pages. Confirm current charges, timings and submission arrangements with the department. [Ordinary passports](https://www.immigration.gov.lk/pages_e.php?id=8) · [Birth certificate copies](https://www.rgd.gov.lk/web/index.php/en/services/civil-registration/birth/obtain-certified-copies-translations) · [New driving licence](https://dmt.gov.lk/index.php?catid=12&id=48&itemid=164&lang=en&option=com_content&view=article)

Sinhala and Tamil answers use the same English evidence and are labeled as AI translations. The language selector controls the reply unless automatic detection is enabled. Some checklist and source material remains in English. Use the [native-speaker review checklist](DEMO_GUIDE.md#language-review) before representing translations as reviewed.

The initial corpus is small and each service is identified before ranking. Local keywords and a few Sinhala/Tamil topic aliases cover the tested queries without another API call. An offline comparison against judged queries in all three languages would establish whether Google embeddings improve search within a service. Keep the service filter even if hybrid ranking is added. [Google embedding documentation](https://aistudio.google.com/docs/embeddings)

## Verification and demonstration

```bash
npm run lint
npm test
npm run build
node scripts/live-smoke.mjs
node scripts/expanded-smoke.mjs
```

Tests use the real HTTP stack with a separate test-only Gemini adapter. The passport API smoke consumes two live calls, and the expansion smoke consumes five. The optional browser test uses an installed Chromium executable identified by `CIVICREADY_CHROMIUM`. Set `CIVICREADY_GUIDES_ONLY=1` to verify the expanded guides at 390 px without model calls. The default browser run exercises the live passport journey and PDF print. See [DEMO_GUIDE.md](DEMO_GUIDE.md) for scripts and sample selection.

1. Ask “I need to get a passport. How do I do that?” and open an inline department citation.
2. Open the passport checklist, start the readiness check, and answer **Yes / No / No** for the scope, married name and profession questions.
3. Go to **Upload**, select any base item, confirm synthetic consent and choose **Analyze sample**. Each button creates a plain fictional PDF and sends its bytes to Gemini.
4. Assess with only that item to show three missing items. Choose **Analyze incomplete sample** or **Analyze unreadable sample** on a required item to demonstrate a blocked result. Return to the complete samples for all four base items, review outcomes and refresh the report.
5. Point out that the AI reads fields and explains source material, the rules calculate readiness, and the PDF content is fictional. The samples have no official layouts, issuer seals or real personal details.

## Security and deployment

The demo is designed for adults using synthetic files. Keep real identity details out of chat and uploads. The backend applies same-origin checks, size limits, rate control and a four-request Gemini concurrency ceiling. Signature checks reject common format mismatches and are not a full file-security parser. Raw files are processed in memory. Masked results go to the UI. Extracted fields and session-scoped duplicate fingerprints expire in about 30 minutes or are removed earlier when evidence is deleted. Conversations and reports clear on reload. Theme and language preferences persist. Production error logs contain a generated request ID, status and duration, without prompts, paths, headers or document data. Cloud Run access and retention must be reviewed independently before broader use. [Gemini Developer API terms](https://aistudio.google.com/docs/terms)

To preview the production package locally, run `npm run build` and `npm start`. The [Dockerfile](Dockerfile) packages the SPA and API on the same origin and binds Cloud Run’s `PORT`. Docker’s daemon was unavailable during this pass. No cloud resources were created.

### Cloud Run deployment after approval

Use a billing-enabled project approved by the owner, an existing Secret Manager secret containing the Gemini key, and an authorized runtime service account. Run from the checkout in Bash or Cloud Shell, with a deployed source account authorized to build and deploy. The project must already have Cloud Run, Cloud Build, Artifact Registry and Secret Manager enabled. Keep the Gemini key out of shell arguments and source uploads.

```bash
PROJECT_ID=your-approved-project
REGION=asia-south1
SERVICE=civicready
SECRET_ID=civicready-gemini
SECRET_VERSION=1
RUNTIME_SA="civicready-runtime@${PROJECT_ID}.iam.gserviceaccount.com"

gcloud secrets add-iam-policy-binding "$SECRET_ID" --project="$PROJECT_ID" \
  --member="serviceAccount:$RUNTIME_SA" --role=roles/secretmanager.secretAccessor

gcloud run deploy "$SERVICE" --project="$PROJECT_ID" --region="$REGION" \
  --source=. --service-account="$RUNTIME_SA" --no-allow-unauthenticated \
  --port=8080 --min-instances=0 --max-instances=1 --concurrency=8 --timeout=60s \
  --set-secrets="GEMINI_API_KEY=${SECRET_ID}:${SECRET_VERSION}" \
  --set-env-vars="ENABLE_SYNTHETIC_ANALYSIS=true"

gcloud run services proxy "$SERVICE" --project="$PROJECT_ID" --region="$REGION" --port=8080
```

Give approved testers `roles/run.invoker` on the service. Through the private proxy, verify `/api/health`, a service deep link, one chat and one fictional upload. Review service and project quota before the demo. Restarts and scale-to-zero can clear temporary evidence. The runtime is limited to one instance for this demo. [Cloud Run source deployments](https://docs.cloud.google.com/run/docs/deploying-source-code) · [Secret Manager on Cloud Run](https://docs.cloud.google.com/run/docs/configuring/services/secrets) · [Private service testing](https://docs.cloud.google.com/run/docs/triggering/https-request)
