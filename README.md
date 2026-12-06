# CivicReady — Sri Lankan Citizen Service Document Readiness & Verification System

CivicReady is an AI-assisted citizen guidance and document preparation platform designed to help Sri Lankan citizens understand public service procedures, prepare required documents, check cross-document consistency, and review readiness before visiting government offices.

> **Disclaimer:** CivicReady is an independent citizen assistance and preparation tool. It is **not** an official Sri Lankan government website, does not authenticate legal documents, and does not grant official approvals. All Phase 1 analysis results and unverified service entries are clearly marked as **Demonstration Data**.

## Phase 1 Scope (Implemented)

- **Landing Page (`/`)**: Multilingual entry point (English, Sinhala, Tamil), service search, popular citizen services, workflow overview, and privacy principles.
- **Government Service Explorer (`/services`, `/services/:id`)**: Searchable catalogue covering Passports, National Identity Cards, Birth & Marriage Certificates, Driving Licences, Police Clearance Certificates, and Grama Niladhari Residence Certificates.
- **AI Citizen Service Assistant (`/assistant`)**: Conversational guidance with intent detection, clarifying follow-ups, personalized checklists, expandable source citations, and attachment support.
- **Guided 7-Step Preparation Workflow (`/applications/:id`)**: Eligibility tailoring, personalized checklist, drag-and-drop & synthetic document upload, simulated field extraction, explainable readiness scoring, cross-document consistency comparison, and action plan generation.
- **Citizen Dashboard (`/dashboard`)**: Active sessions, readiness progress visualization, pending actions, and masked document summaries.
- **Document Vault (`/documents`) & Readiness Reports (`/reports/:id`)**: File validation, masked field inspection, printable/exportable unofficial readiness assessments.
- **Mock Authentication & Settings (`/login`, `/register`, `/settings`)**: Zod-validated demo auth, language switcher, light/dark mode, consent toggle, and document deletion controls.

## Local Setup

```bash
npm install
npm run dev
```

Run unit tests for the readiness scoring, masking, RAG, and assistant logic:

```bash
npx --yes tsx --test src/lib/validation/readinessEngine.test.ts
```

Build for production:

```bash
npm run build
```
