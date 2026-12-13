# Agent guide

Static cookbook site: Astro, no database. Content is plain files.

- `cookbooks/` — content. One folder per cookbook, one folder per recipe.
- `agents/` — **read this first** for any content task (extracting recipes
  from photos/PDFs, translating, adding photos). Start at `agents/README.md`.
- `sources/` — raw source material (photos, PDFs). Read only; large files are
  not committed.
- `src/` — site code. `src/lib/` loads and validates content.
- `themes/` — all visual design (CSS, fonts). Components must not hold
  colours, fonts or spacing values; put them in the theme.
- `site.config.mjs` — site title, languages, active theme.
- `tools/` — scripts behind `npm run pages | new | check`.

Commands: `npm run dev`, `npm run check`, `npm run build` (includes a link
check of `dist/`), `npm test`.
