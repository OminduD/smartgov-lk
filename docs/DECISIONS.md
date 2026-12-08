# Redesign decisions

Decisions taken while building `docs/REDESIGN_PLAN.md` that the plan did not cover.

- **Phase 0 — pdf.js worker:** loaded with Vite's `?url` import in `src/lib/media/pdfjs.ts` (no `postinstall` copy step), and pdf.js itself is dynamically imported so it stays out of the main bundle.
- **Phase 0 — fonts:** Inter and Kalam added to the existing Google Fonts link; the old fonts are removed in Phase 1 with the palette.
- **Phase 1 — palette migration:** the old `brand-*` scale is re-pointed at the new blue so pages not yet replaced stay coherent until Phase 8; new screens use only the semantic tokens (`ink`, `paper`, `surface`, `surface-2`, `line`, `primary`, `ok`, `warn`, `wrong`, `highlight`). `surface-2`, `line`, `ink-soft` and `primary-ink` were added for secondary fills, dividers, muted text and text on primary.
- **Phase 1 — routing:** new screens mount under `<Shell />` as layout routes; old pages keep their routes until each new screen replaces them (deleted in Phase 8). `/styleguide` is only registered when `import.meta.env.DEV`.
- **Phase 1 — logo:** `civicready-mark.svg` recoloured to primary blue + highlight yellow; the PNG icons are left for Phase 9 polish.
