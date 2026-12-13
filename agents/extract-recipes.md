# Extracting recipes from photos, scans and PDFs

Use this when someone drops source material (phone photos of a notebook,
scanned pages, a PDF, a screenshot) into `sources/<source-name>/` and asks
for the recipes to be added to a cookbook.

Read `recipe-format.md` first. It is the contract; this file is the procedure.

## 0. Set up

1. Find the target cookbook. If the request names one that does not exist,
   create `cookbooks/<slug>/cookbook.yaml` (see `recipe-format.md`).
2. Never modify or delete anything in `sources/`. It is the read-only original.
3. Open (or create) the log `sources/<source-name>/EXTRACTED.md`. Every source
   file gets one row there, so the next agent knows what is already done.

## 1. Make the pages viewable

| Source | Do this |
|---|---|
| Photos (`.heic`, `.jpg`, `.png`) | `npm run pages -- sources/<source-name> <cookbook>` → web-ready copies in `cookbooks/<cookbook>/pages/`, rotated and stripped of GPS metadata. |
| Photos of an open book where every photo is a two-page spread | add `--split` to cut at the spine. Check a few results; mixed material (sticky notes, single pages) must not be split. |
| Photos taken sideways | look at a contact sheet of `pages/`, then re-run with `--rotate 270=IMG_0087..IMG_0125` (90 = clockwise, 270 = counter-clockwise; names or ranges, comma separated). Record the exact command in the log. |
| PDF with text | `pdftotext -layout file.pdf out.txt` (poppler) to read the text; still render pages for `pages/` so the original can be shown. |
| PDF scanned / handwritten | `pdftoppm -r 150 -jpeg file.pdf sources/<source-name>/_render/page` then run `npm run pages` on that folder. |
| PDF with food photos inside | `pdfimages -j file.pdf sources/<source-name>/_images/img` and pick the real dish photos (skip logos, icons, decorations). |

If a tool is missing, say which one and use the nearest available route (for
example read the PDF directly if your environment can).

## 2. Read every page

Look at each page image at full size. For each page:

- List every recipe that **starts** on it. A recipe starts at its title
  (in handwritten notebooks often underlined or in another ink colour).
- If the text at the top of a page continues a recipe from the previous page,
  join it to that recipe and add both page files to its `pages:`.
- Note who the recipe is credited to (`(teta B…)`, `→ babka B`) —
  that goes to `credit` in `recipe.yaml`, not into the title. Write a surname
  as its initial only ("Teta B."): the repository is public.
- Crossed-out text: leave it out. Text added in the margin or between lines:
  include it where the arrow or position puts it.
- Things that are not recipes (shopping lists, phone numbers, doodles):
  skip, but mention them in the log row.
- A page that is unreadable (blurred, cut off): log it as such. Do not guess
  a recipe from it.

## 3. Write the recipe folder

For each recipe create `cookbooks/<cookbook>/<slug>/` with `recipe.yaml`,
`sk.md` and `en.md` exactly as `recipe-format.md` describes.

Transcription rules (the source language file — usually `sk.md`):

- **Faithful, not improved.** Keep every amount, unit, temperature and time as
  written. Do not add ingredients, amounts or steps that are not in the source.
  If the source says "soľ podľa potreby", write that. If it gives no amount,
  give none.
- Handwritten notebooks are often in block capitals without diacritics: write
  normal Slovak sentence case with correct diacritics (`MUKA HL.` →
  `hladká múka`).
- Expand short forms into readable words where the meaning is certain:
  `kav. lyž.` → `kávová lyžička`, `pol. lyž.` → `polievková lyžica`,
  `H2O` → `voda`, `hl. múka` → `hladká múka`, `bal.` stays `bal.`.
- Put ingredients in `ingredients:`, amount first. Group with a heading line
  ending in `:` when the source has parts (cesto / plnka / poleva).
- Put the method into numbered steps. If the source has only ingredients and
  no method, write one honest step such as "Postup nie je v zošite zapísaný."
  rather than inventing one — and in English "The notebook gives no method."
- Variants written as "menšia dávka / väčšia dávka": keep both as ingredient
  groups.
- Anything you cannot read with certainty: write your best reading followed by
  `[?]`, and add an entry to `uncertain:` that quotes it. Then set
  `status: needs-check`.

Then write the other language — see `translate.md`.

Choose `kind` from the list in `recipe-format.md` (what the dish *is*), add
1–3 `tags` (reuse existing slugs in `cookbooks/tags.yaml` first, add new ones
there with both labels), and `pages:` with the page file name(s).

## 4. Images of the food

If the source contains a photo of the finished dish, save it to the recipe's
`photos/` folder (crop away anything that is not the dish, keep the longest
side ≥ 1200 px when possible). Never use a page scan as a food photo; scans go
to `pages/`. Never download stock photos or generate pictures and present them
as the real dish.

## 5. Log and check

1. Append one row per source file to `sources/<source-name>/EXTRACTED.md`:

   ```
   | IMG_0066.HEIC | velkonocny-syrek, velkonocna-hrudka | spread, right page continues syrek |
   ```

2. Run `npm run check`. Fix every error it names. Warnings about unknown tags
   mean you forgot a line in `tags.yaml`.
3. Run `npm run build` when you can; it fails loudly on any broken file or link.
4. Report: how many recipes were added, how many are `needs-check`, which
   pages were skipped or unreadable, and anything you were unsure about.

## When working in parallel

If several agents split one source, give each a range of files. An agent owns
every recipe that **starts** in its range, may read one page past its range to
finish a recipe, and must skip text at the top of its first page that
continues a recipe from before its range. Each agent writes its own log file
`EXTRACTED-<range>.md`; merge them afterwards.
