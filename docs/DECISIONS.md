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
