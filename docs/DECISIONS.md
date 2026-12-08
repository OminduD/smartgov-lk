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
