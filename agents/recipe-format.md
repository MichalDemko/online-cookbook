# Recipe format — the contract

Everything the website shows comes from plain files in `cookbooks/`. There is
no database and no list to update: a folder that follows this format appears
on the site after the next build. `npm run check` validates every file and
names the folder and field when something is wrong.

```
cookbooks/
  tags.yaml                     # tag slug → Slovak and English label
  <cookbook>/                   # e.g. mama, asian
    cookbook.yaml               # title, description, colour of the book
    pages/                      # original page images (scans/photos of the source)
      IMG_0065.jpg
    <recipe-slug>/              # e.g. zazvorovica
      recipe.yaml               # language-neutral facts
      sk.md                     # Slovak text
      en.md                     # English text
      photos/                   # photos of the finished food (optional)
        hotove.jpg
```

## Names

- **Cookbook folder**: short ASCII slug, lowercase, hyphens: `mama`, `asian`, `babka-recepty`.
- **Recipe folder**: ASCII slug of the Slovak title, lowercase, hyphens, no
  diacritics: "Vianočné rúrkové oblátky" → `vianocne-rurkove-oblatky`. If the
  folder already exists for a *different* recipe, add the credit or a number:
  `vianocne-trubicky-barathova`, `linecke-2`.
- Folders and files starting with `_` or `.` are ignored by the site (use
  `_drafts/` for work in progress if you like).

## `cookbook.yaml`

```yaml
title:
  sk: Mamina kniha
  en: Mum's notebook
description:
  sk: Recepty z maminho zošita, písané rukou rokmi.
  en: Recipes from Mum's handwritten notebook, collected over the years.
author: Mama            # optional
order: 1                # optional, lower comes first on the home page
color: "#1d6b73"        # optional, the colour of the book cover on the shelf
sample: true            # optional, only for starter recipes: kept off "recently added"
```

## `recipe.yaml`

```yaml
kind: cake              # required, picks the drawing shown when there is no photo
tags: [vianoce, pecivo] # optional, slugs defined in cookbooks/tags.yaml
credit: Teta B.         # optional, who the recipe came from: first name (or "Teta", "Babka")
                        # and only the initial of a surname. The repository is public, so never
                        # write a full surname here, in notes or in the body.
servings: 4             # optional, a number
yield: 2 plechy         # optional, free text when "servings" does not fit (e.g. "40 kusov")
time:                   # optional, minutes
  prep: 30
  cook: 45
  rest: 720             # waiting, rising, setting, chilling
temperature: 180        # optional, oven °C
pages: [IMG_0066.jpg]   # optional, file names in ../pages/ that show this recipe
status: published       # published | needs-check | draft
order: 10               # optional, sort order inside the cookbook
added: 2026-12-13       # optional, date the recipe was added
```

`kind` is one of: `soup`, `main`, `side`, `salad`, `bread`, `cake`, `cookie`,
`dessert`, `drink`, `preserve`, `sauce`, `snack`.

`status`:
- `published` — checked, shown normally.
- `needs-check` — shown, with a "compare with the original page" badge.
  Use it whenever the transcription has any `uncertain` entry.
- `draft` — not built at all.

## `sk.md` and `en.md`

Front matter (YAML between `---` lines), then the method in Markdown.

```markdown
---
title: Zázvorovica
summary: Domáca zázvorová pálenka s medom.
ingredients:
  - 1 l domácej pálenky (calvados)
  - 300 g zázvoru
  - 200 g medu
uncertain:
  - "množstvo medu je rozmazané [?]"
---

1. Zázvor umyť a nastrúhať na jemno, netreba ho šúpať.
2. Zaliať pálenkou a nechať stáť 5 dní.
3. Potom precediť a pridať 200 g medu.

> Tip: pokojne dlhšie, chuť zosilnie.
```

Front matter fields:

| field | required | meaning |
|---|---|---|
| `title` | yes | name of the dish in this language |
| `summary` | no | one sentence for cards and search |
| `ingredients` | no | list of strings, one ingredient each. Start every line with the amount when there is one (`500 g múky`, `1/2 l mlieka`, `2 vajcia`). The servings scaler multiplies every amount in the line, but not temperatures, percentages, sizes, times or the size of each item after `x` / `×`. A line ending with `:` is a group heading (`Cesto:`, `Plnka:`). |
| `uncertain` | no | words or amounts you could not read with certainty, each as a short quoted note. Anything here ⇒ set `status: needs-check`. |
| `translation` | no | `machine` when this file was translated by an agent and not yet read by a person; the site shows a small note. |

Body: the method as a numbered list (`1.`, `2.`, …). Cook mode highlights these
steps one by one. Free paragraphs, `> tips` and `### sub-headings` are fine after
or between the steps.

Amounts: write numbers as digits, keep the source's units (`g`, `kg`, `dkg`,
`l`, `dl`, `ml`, `ks`, `PL` = polievková lyžica, `ČL` = čajová lyžička, `KL`
= kávová lyžička, `bal.` = balíček). Fractions as `1/2`, decimals with a
comma in Slovak (`1,5 kg`) and a dot in English (`1.5 kg`). Ranges as `3/4-1`.

## `cookbooks/tags.yaml`

```yaml
vianoce: { sk: Vianoce, en: Christmas }
pecivo: { sk: Pečivo, en: Baking }
```

Add a line here for every new tag slug you use. Unknown slugs build but show
the raw slug, and `npm run check` warns.

## Photos

- `photos/` inside a recipe folder: photos of the finished dish. Every
  `.jpg`, `.jpeg`, `.png`, `.webp` or `.avif` file there is shown, sorted by
  file name; the first one is the cover. Name them `01-hotove.jpg`,
  `02-rez.jpg` to control the order.
- `pages/` inside a cookbook folder: pictures of the original source pages.
  Recipes point at them with `pages:` in `recipe.yaml`. One page can belong to
  several recipes.
- The site resizes and re-encodes everything at build time and strips
  metadata. Originals can be large, but keep them under ~8 MB.
- HEIC is not supported by the build: convert first (`npm run pages`, or
  `sips -s format jpeg in.heic --out out.jpg` on macOS).
