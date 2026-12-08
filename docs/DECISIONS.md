# Redesign decisions

Decisions taken while building `docs/REDESIGN_PLAN.md` that the plan did not cover.

- **Phase 0 — pdf.js worker:** loaded with Vite's `?url` import in `src/lib/media/pdfjs.ts` (no `postinstall` copy step), and pdf.js itself is dynamically imported so it stays out of the main bundle.
- **Phase 0 — fonts:** Inter and Kalam added to the existing Google Fonts link; the old fonts are removed in Phase 1 with the palette.
