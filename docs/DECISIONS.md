# Redesign decisions

Decisions taken while building `docs/REDESIGN_PLAN.md` that the plan did not cover.

- **Phase 0 — pdf.js worker:** loaded with Vite's `?url` import in `src/lib/media/pdfjs.ts` (no `postinstall` copy step), and pdf.js itself is dynamically imported so it stays out of the main bundle.
- **Phase 0 — fonts:** Inter and Kalam added to the existing Google Fonts link; the old fonts are removed in Phase 1 with the palette.
- **Phase 1 — palette migration:** the old `brand-*` scale is re-pointed at the new blue so pages not yet replaced stay coherent until Phase 8; new screens use only the semantic tokens (`ink`, `paper`, `surface`, `surface-2`, `line`, `primary`, `ok`, `warn`, `wrong`, `highlight`). `surface-2`, `line`, `ink-soft` and `primary-ink` were added for secondary fills, dividers, muted text and text on primary.
- **Phase 1 — routing:** new screens mount under `<Shell />` as layout routes; old pages keep their routes until each new screen replaces them (deleted in Phase 8). `/styleguide` is only registered when `import.meta.env.DEV`.
- **Phase 1 — logo:** `civicready-mark.svg` recoloured to primary blue + highlight yellow; the PNG icons are left for Phase 9 polish.
- **Phase 2 — quick chips:** the plan's `driving-licence-first` id doesn't exist; the registry id is `driving-licence-new` (`src/lib/services/display.ts`).
- **Phase 2 — Gemini adapter (§6) done early:** `/api/intent` needs the `intent` task and cache, so the full fallback chain (models × comma-separated keys, 60 s / 1 h cooldowns), LRU cache (300 entries, 6 h) and minimal thinking landed in Phase 2. If a model rejects `thinkingLevel`, the call is retried once without it. TTS uses the first key only.
- **Phase 2 — intent schema:** the plan's `'none'` enum value made `gemini-3.1-flash-lite` hang until timeout on off-topic text ("pizza"); the schema now allows an empty `matches` array instead. Catalogue lines include the short description so Gemini doesn't confuse life events (it mapped "my child was born" to death registration before).
- **Phase 2 — when Home navigates:** a single AI match, or a top match marked `high` with no other `high`, goes straight to the helper; otherwise "Did you mean…" chips (e.g. "going abroad for a job" → Passport / Police clearance, both genuinely needed). If Gemini is unavailable the route returns local suggestions (`source: 'local'`, `medium`).
- **Phase 2 — i18n:** added `tf(path, vars)` for `{name}` templates.
- **Phase 3 — AppStateContext:** not trimmed yet; the old pages still depend on it. `PacksProvider` sits alongside it, and the trim to theme + language happens in Phase 8 with the deletions.
- **Phase 3 — default answers:** list-changing yes/no questions show "No" preselected (as in the §4.2 mock) and are treated as "no" until answered; `scopeConfirmed` is never asked and treated as "yes" (the "Not you?" line replaces it).
- **Phase 3 — storage:** two IndexedDB databases (`civicready-packs`, `civicready-blobs`) because idb-keyval creates one object store per database. Without IndexedDB, packs and blobs live in memory for the visit.
- **Phase 3 — item status:** open problems win over the stored check result (`wrong (n)` beats `ok`). An added but unchecked document shows "Added" with a paperclip, not a spinner.
- **Phase 3 — form ids:** besides the three in §5.1, the K-35A rows of the passport renewal/lost/damaged guides map to `k35a`, the NIC replacement/amendment rows to `drp1`, and B63a / B24 / DS 4 to their own ids (no maps yet, so they get the "map a blank copy" flow).
- **Phase 4 — K35A source:** `public/forms/k35a.pdf` is the department's `passport_application.pdf` (2 A4 pages) and `public/forms/k35a-instructions.pdf` is `instructions_english_td.pdf` (a scan with no text layer), both downloaded on 2026-12-08.
- **Phase 4 — map authoring:** `scripts/forms/map-form.ts` works (one Gemini call per page), but its draft with `gemini-3.1-flash-lite` found only 9 of the 26 fillable areas, and its boxes were off by 1–3 %. So the reviewed `k35a.json` was authored by measuring boxes on a 1000 px render (`scripts/forms/k35a-reviewed.py` regenerates it) and checked with `scripts/forms/overlay.mjs`. Running the script with a stronger `GEMINI_DOCUMENT_MODEL` should give a better draft for other forms. Gemini response schemas must not use `.max()` on arrays ("too many states for serving").
- **Phase 4 — map schema additions:** `cellPitch` (map), `rows`, `freeText` and `exampleParts` (field) so examples are written one letter per cell and ✓ lands in the right cage. `instructionsFile` / `source.instructionsUrl` link the official instruction sheet.
- **Phase 4 — Tamil:** form maps carry English and Sinhala (per §5.2); Tamil UI falls back to English text for map content.
- **Phase 4 — B63:** not mapped (plan: "if time allows"); B63 shows the "not mapped yet" state.

## Phase 5 (with mid-phase feedback, 2026-12-08)

- **Gemini reads, code decides — form rules.** Gemini transcribes handwritten boxes verbatim (case kept) and code decides BLOCK CAPITALS / phone format; split dates (Date | Month | Year) are transcribed part by part and assembled in printed order by code. Asking Gemini to judge rules directly gave many false positives.
- **Visual rules are warnings.** "Signature must not touch the border" / "tick only one cage" are judged by Gemini and shown as "worth checking" (skippable), not must-fix, because they are the least reliable.
- **Rule breaks don't downgrade the document.** A form with rule breaks stays `requirement_satisfied` for cross-document checks; the breaks are their own problems.
- **Score counts problems.** The ring = mandatory items added with no must-fix problem (a mismatch costs both documents).
- **Names in a different order match.** Same words in another order (surname first/last) is a confirmed match.
- **Per-document flow (user feedback).** Add & check is a page tray (photos/PDF/camera, ≤4 pages, reorder) → Analyze → quiz-style fix guide per document (skip allowed) → next document. Check is possible as soon as one item is added. Missing items show as "Still to add", not as errors.
- **Line-by-line checks.** Assess also returns `checks` (ok / warn / wrong per document) built deterministically from the report.
- **Live official forms.** `/api/forms/:id/official.pdf` fetches the department's PDF (6 h cache), compares it with the mapped copy (`same` / `changed` / `fallback`), and the guide uses it when unchanged.
- **"This page is different from mine".** Gemini locates the known boxes on the user's photo; code fits a robust per-axis scale+offset and moves every box (fields, examples, option cages).
- **Unmapped forms.** Gemini drafts a guide page by page from the user's own copy, shown as an AI draft.
- **Per-box Ask, option explanations, "Do you…?" questions** added to the form map (`options`, `ask`); answers kept in `pack.formAnswers`.
- **Home = original animated landing hero** with the smart search: obvious → helper, otherwise → Civic AI with the question sent. Live mode and All services on Home; Civic AI button in the top bar; floating button opens Civic AI. `/services` is the new catalogue page (`/browse` redirects).
- **Original maroon/cream palette and Plus Jakarta Sans / Public Sans restored** (user request); redesign tokens mapped onto it.
- **Camera auto-capture** only fires on a bright frame with a detected document (it captured a black frame before); the page tray uses manual capture.

## Dynamic helpers and in-place Civic AI (2026-12-08)

- **Services not in the catalogue** are built on demand at `/helper/new?q=…` (ids start `ai-`). Gemini uses Google Search grounding when the key allows it; otherwise it names official pages, the server reads them, and Gemini drafts only from that text. Code keeps only public `.lk` citations whose pages answer; a slow but existing site is kept as "to confirm". Built helpers are labelled unreviewed, stored on the server (`server/.data/`, gitignored) and on the device.
- **Researched guides added** by sub-agents from official sources: Aswesuma (apply, appeal/update), university admission (UGC), Mahapola (the bursary is covered there). No amounts or dates that weren't officially published. New categories: welfare, education.
- **How to prepare** tab for every non-form item (Gemini, grounded on the service's reviewed facts).
- **Civic AI inside helpers opens as a side panel** (bottom sheet on phones) so the person keeps their place; elsewhere it opens the full page.
- **Gemini fallback model** gemini-3.5-flash-lite added; a search-quota 429 no longer rests the key for normal calls.

## Overnight build: every form, three languages, extension (2026-12-08 → 09)

- **Sample images** (`public/samples/`, made by `scripts/demo/make-samples.mjs`) for envelope, photo, GN certificate, passbook, medical, A/L results, affidavit, receipt, passport, driving licence, police report. They are drawn mock-ups with numbered notes, never real documents.
- **Every form-like item gets a box-by-box guide.** Mapped forms use the reviewed map. Unmapped forms: the person uploads photos/PDF (or we load the official PDF from the service's own cited source, server-fetched, PDF only, ≤10 MB) and Gemini drafts the boxes. Non-forms get "How to prepare".
- **New form maps** (B63, B63A, DRP1, CR02, Aswesuma application/claim/form B, lost-passport complaint …) drafted by a sub-agent from the official PDFs, saved with `reviewed: false`. The guide shows an "AI-drafted guide" notice for those.
- **Content translations:** UI strings in `src/locales/*.json`; content (service text, requirements, form guidance, sample notes) in `src/data/i18n/content.{si,ta}.json`, keyed by a hash of the English text (`src/lib/i18n-content/key.ts`). Both were translated by AI sub-agents. Anything without a translation (AI-built helpers, new data) is translated at runtime by `/api/translate` (Gemini, cached on server and device); English shows until it arrives. Regenerate the source list with `npx tsx scripts/i18n/extract-content.ts`.
- `i18n-work/` (translator inputs/outputs) is gitignored; the shipped dictionaries are the source of truth.
- **Browser extension** (`extension/`, MV3): reads labels on online government forms (never values), asks `/api/assist/form`, shows a card per field in en/si/ta, and checks NIC/phone/email/date formats on the device. Practice page: `/demo/online-form.html`. See `extension/README.md`.
- **Ready page** (`/helper/:id/ready`) and **My documents** (`/my`, `/my/:packId`) built per plan §4.6–4.7. Old `/services/:id` now redirects to the helper; `/documents` to `/my`; the assistant's "start" opens the helper.

## Online applications and the extension page (2026-12-09)

- **Online guides** (`src/data/online/*.json`, page `/helper/:id/online`): one step per portal screen with a practice copy (fictional example, or "Try it" with on-device format checks) and a card per field. Researched by sub-agents: UGC (from the 2025/26 Handbook screenshots), Mahapola (BankApp2025 portal + university notices), passport (labels from the portal's own English text file), police clearance (from the portal's code), IRD TIN (IRD quick guide), Aswesuma eServices. All `reviewed: false`.
- **Passport online covers renewal and damaged only**: the portal says first-time and lost-passport applicants can't apply online.
- **Mahapola GN certification** is the last section of the printed online application (your correction), not a separate report; the police-report advice was removed.
- **/extension**: zip download (built by `npm run package:extension`, not committed), install steps, and the practice form running the real content script in-page (`/demo/online-form.html?demo=1&lang=si`). Linked from home, helpers' online guides and the footer.
- **Fixed:** `/api/assist/form` always failed (Gemini rejected its response schema's limits). Dev builds now log Gemini's 400 reason.
- **B121, E41, B100 (marriage notice)** mapped; the marriage-certificate item offers a B121/E41 switch. Items naming a form code are treated as forms (upload/AI guide when unmapped).

## Needs your decision

0. **Form maps (details).** 8 maps were hand-measured from the official PDFs by a sub-agent: B63, B63A, CR02 (3 of 4 pages; page 4 is officer-only), DRP1 (5 of 8; the rest are instructions), lost-passport complaint, Aswesuma application, claim/objection (+ Forms A, C) and Form B. Gemini drafts were too weak, so none ship. Skipped: B24 (GN's own report, no public PDF) and DS 4 (no official blank PDF found); their `formIds` entries point at nothing and those items use the upload-a-photo guide. Open points: B63/B63A fees are as printed (2016–17) with a "check current fee" note; the complaint form's dates assume DDMMYYYY and its NIC row has 10 boxes (guide says to write a 12-digit NIC along the row); Form B's relationship codes are printed in two lists that both start at 1, so the guide names them instead. The two Aswesuma PDFs are 5–7 MB each in `public/forms/`.

1. **Unreviewed form maps ship.** The new maps are AI-drafted from official PDFs and marked `reviewed: false` (visible notice). Keep them for the demo, or hide until someone checks each box against the paper form?
2. **Translations need a native review.** Sinhala and Tamil were produced by AI agents. Especially check legal terms, department names, and the Aswesuma text (sources were Sinhala PDFs translated to English, then back).
2b. **Terms the translators flagged for review:** "Moor" → මුස්ලිම් (certificates may say ශ්‍රී ලංකා මුවර්); WBB written out in full (long); "circle the number" phrasing varies in Sinhala; "cage/box" is කොටුව / கட்டம் (DRP1's own print may differ); Tamil "household" = குடும்பம். Where a map has its own `labelSi`, that wins over the translated label. Exam term "Common General Paper" in Tamil needs confirming.
3. **Runtime translation costs Gemini calls** for anything not in the dictionaries. Fine for the demo; for production consider turning it off (`tc` then shows English).
4. **Default fallback model** changed to `gemini-3.5-flash-lite,gemini-3.1-flash-lite` because 3.1 returned 503/504 often. Revert if you prefer.
5. **Search grounding needs a paid key.** The current key has no Google Search quota, so dynamic helpers use the "read official pages" fallback. A key with grounding makes them better.
6. **Discovered helpers storage** is a JSON file in `server/.data/` (gitignored). For a hosted demo, it resets on every deploy; a database is needed if they should persist.
7. **Extension:** done: the manifest now carries a public `key`, so the id is always `ioojebelioheefhmlfapbeibijfofemn`; production accepts only that id unless `ALLOWED_EXTENSION_IDS` is set. Still yours: the production server address (no real deploy domain exists yet; users can enter one in the popup, which asks for permission). Set `ALLOWED_EXTENSION_IDS` once the Chrome Web Store assigns the published id. `formAssist` vs `assistForm` task names kept.
8. **Old pages:** done: deleted ServiceDetail, Documents, Dashboard, ApplicationWorkflow, Report, CompareServices, Auth and Landing pages plus UI-only orphans; `/dashboard`, `/applications/:id`, `/reports/:id` redirect to `/my`, `/compare` to `/services`, nav links point to My documents. Library modules that still have tests (`seedData`, `dashboard/summary`, `report/exportReport`, `mockAssistantService`) are kept. `scripts/browser-smoke.mjs` now walks the new flow (assistant → helper → K35A guide → Ready + PDF → My documents).
9. **PR #8** is closed but still visible with its old history. Only GitHub Support can delete it and purge the old SHAs (27c2946, fe97148..d6b9d47).
11. **Online guides need a walk-through on the live portals** before `reviewed: true`. Weakest: Mahapola family/income/GN screens (from your correction and paper forms, not seen online), TIN (2015 screenshots), Aswesuma after-login screens (unseen), police clearance's Google sign-in and payment pages (unseen). Police portal now accepts JPEG/PDF under 1 MB (service data says PDF under 250 KB; guide says stay under 250 KB to be safe).
12. **E41 also covers Muslim divorce certificates.** Link it from a divorce service later? Fees printed on B121 (LKR 100/200) differ from RGD's site (120/250); guidance shows both.
13. **My stray production server** held port 3001 overnight after being reported as stopped, so your dev backend couldn't start and the app used a stale build. I stopped it and started the current backend on 3001 (`node --watch build/dev-server.mjs`); restart `npm run dev` to go back to your own setup.
10. **Live check (2026-12-09):** the production build ran briefly before low memory stopped it. Seen working: B63 guide in Tamil with translated labels, rules and mistakes, and the "AI-drafted guide" notice. Fixed from that: example crops for small boxes were blown up to page height (now capped at ~9rem tall); PDF pages now appear one by one. All 8 new PDFs open with pdf.js and their page sizes match the maps. Still not clicked through: a live dynamic-helper build, loading an official PDF, Ready/My visually, the extension in real Chrome. Run `npm run build && node scripts/browser-smoke.mjs` when you have memory to spare.

## Live online help, screenshots in Civic AI, recent chats (9 Dec 2026)

- **No hand-written portal screens.** `src/data/online/*.json` now holds only the portal's name, address and official links. The online help page (`/helper/:id/online`) shows the screen the person has open on the official site, read live by the extension (labels only, never values), with Civic AI's help for each real box. The practice copy, made-up examples and the extension's practice-form demo are gone.
- **How the live link works:** the extension's content script on the portal reports each scan to the service worker; the content script on the CivicReady tab (page has `<meta name="civicready-app">`, origin = the app address in extension settings or localhost:3000) relays it to the page by `postMessage`. "Open the official site" also turns the helper on for that site. Extension version 0.2.0: people need to reinstall the zip.
- **Screenshots in Civic AI:** paste (Ctrl+V) or drop a screenshot anywhere on the site, or use the picture button in the side panel. `POST /api/assist/screenshot` returns steps and each box's position; the app draws a filled sample on the person's own screenshot on the device (fictional values; fixed values for NIC, phone, email). On the full Civic AI page, pasting or dropping does the same; the paper-clip button keeps the old document-check flow.
- **Side panel everywhere:** the Civic AI button opens the side panel on every page (not only inside a helper), with picture, voice and Live buttons.
- **Recent chats:** Civic AI chats are kept in this browser (`localStorage`, last 30, pictures dropped). The Civic AI page opens on a new chat with past chats on the left (a sheet on phones).

### Needs your decision
14. **Extension origin for production:** set the extension's "CivicReady app address" to the production URL, or the live link stays local-only.
15. **Pre-existing English-only text on the Civic AI page** ("AI Citizen Service Assistant", "Reset chat", the empty-state text) is not translated. Translate it, or leave it until the page redesign?
- **Civic AI chats about anything:** greetings, general questions and questions the reviewed guides don't cover get a normal answer (Google Search when the key allows it; otherwise what the model reliably knows, with where to confirm). When the answer depends on where the person lives (postal code, nearest office), Civic AI asks for their town or area. Reviewed-guide answers with citations are unchanged when the guides cover the question; requests the guides explicitly exclude still offer "Build a helper from official sites".
- **Chat type:** each chat has a type: General or one service. Quick choices are the first six services; "More" searches all. A picture sets it (the picture's detected service), and so does a question that names a service. Answers are tailored to the type.
- **Pictures wait for a question:** pasting, dropping or picking a picture stages it; it is sent with the question. A form screenshot gets steps + a filled sample; any other picture gets the normal picture answer. Any picture in a chat opens full size on the page with a close (X) button.
