# Instructions for agents

This folder tells any coding agent (Claude, Codex, Cursor, …) how to work on
the cookbook's **content**. Code lives in `src/`, design in `themes/`; you
should not need to touch either to add recipes.

| File | Read it when |
|---|---|
| [recipe-format.md](recipe-format.md) | always — the exact folder and file format every recipe follows |
| [extract-recipes.md](extract-recipes.md) | you are given photos, scans or PDFs and asked to turn them into recipes |
| [translate.md](translate.md) | you write the second language of a recipe |
| [add-photos.md](add-photos.md) | you are given photos of finished dishes to attach to recipes |

## The short version

1. Raw material goes to `sources/<name>/` and is never edited.
2. Page images go to `cookbooks/<cookbook>/pages/` (`npm run pages -- …`).
3. One folder per recipe in `cookbooks/<cookbook>/<slug>/` with `recipe.yaml`,
   `sk.md`, `en.md` and optional `photos/`.
4. Log what you did in `sources/<name>/EXTRACTED.md`.
5. `npm run check`, then `npm run build`. Both must pass.

## Commands

```bash
npm run pages -- sources/<name> <cookbook> [--split]   # photos/scans → pages/
npm run new -- <cookbook> "Názov receptu"               # empty recipe folder
npm run check                                           # validate all content
npm run build                                           # build site + link check
```
