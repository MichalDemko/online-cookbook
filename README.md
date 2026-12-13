# Rodinná kuchárka · Family Cookbook

A static cookbook website. Every recipe is a folder of plain text files, with no
database and no admin panel. It is in Slovak and English, it can hold several
cookbooks, and photos appear when you drop them into a folder. The `agents/`
folder tells any AI agent how to turn photos and PDFs of recipes into those folders.

![Recipe page: the typed recipe next to the original handwritten page](docs/recipe.png)

## Run it

```bash
npm install
npm run dev        # http://localhost:4321 — live reload while you edit files
npm run build      # builds dist/ and checks every link and language page
npm test           # content rules, servings scaler, link checker
```

Needs Node 20 or newer.

## Where things live

```
cookbooks/                 ← CONTENT (the only folder you edit day to day)
  tags.yaml                  tag → Slovak / English label
  mama/                      one folder per cookbook
    cookbook.yaml            title, description, colour of the book
    pages/                   photos of the original notebook pages
    velkonocny-syrek/        one folder per recipe
      recipe.yaml            kind, tags, credit, times, which pages
      sk.md                  Slovak title, ingredients, method
      en.md                  English title, ingredients, method
      photos/                photos of the finished dish (optional)
  asian/ …
themes/                    ← DESIGN (CSS + fonts only)
  _base/base.css             layout shared by all themes, uses only variables
  notebook/theme.css         default look: cream paper, red pen, taped pages
  newsprint/theme.css        alternative look: editorial, big serif headlines
src/                       ← CODE (Astro pages, loader, scripts)
agents/                    ← INSTRUCTIONS FOR AI AGENTS (extract, translate, add photos)
sources/                   ← raw material (HEIC photos, PDFs); read only, not committed
tools/                     ← scripts behind the npm commands
site.config.mjs            ← site title, languages, theme, base path
```

## Everyday tasks

**Add a recipe**

```bash
npm run new -- mama "Bryndzové halušky" --kind main
```

That creates `cookbooks/mama/bryndzove-halusky/` with `recipe.yaml`, `sk.md`, `en.md`
and `photos/`. It starts as `status: draft`, so it is not on the site yet. Fill in
the files, then change it to `status: published` in `recipe.yaml`. The format is in
[agents/recipe-format.md](agents/recipe-format.md). Ingredients go one per line,
amount first (`500 g múky`), so the ½× / 2× / 3× buttons can scale them.

**Add a photo of the food**: copy it into the recipe's `photos/` folder, then
clean it before you commit:

```bash
npm run photo -- cookbooks/mama/bublanina
```

That turns every photo in the folder upright, converts HEIC to JPEG, caps it at
2400 px and removes the GPS location and other metadata. The file in `photos/`
goes into git, so this matters even though the site itself never publishes
metadata. `npm run check` and the build refuse a photo that still carries a
location. The first file (by name) becomes the cover.

**Add a cookbook**: create `cookbooks/<name>/cookbook.yaml` (title in both
languages, optional colour) and put recipe folders next to it.

The Asian kitchen book holds five sample recipes and says `sample: true` in its
`cookbook.yaml`, which keeps them off the home page's "recently added". Replace
them with your own and delete that line, or delete the folder.

**Recipes to check**: `/sk/review/` lists every recipe marked `needs-check`.
It is linked from the footer only while `npm run dev` runs.

**Turn photos or PDFs into recipes**: put them in `sources/<name>/` and ask an
agent (Claude Code, Codex, …): *"Extract the recipes from sources/<name> into
the <cookbook> cookbook, following agents/."* It runs `npm run pages`, reads every
page, writes the folders, logs what it did in `sources/<name>/EXTRACTED.md`
and runs the checks.

**Check before publishing**

```bash
npm run check      # validates all content, names the folder and field on error
```

Recipes read from handwriting that still need a person to check them have
`status: needs-check`. They show a yellow note and a "?" on their card. When
you have compared one with the original page, change it to `published`.
`status: draft` hides a recipe.

## Change the look

All visual decisions are in `themes/`. Components hold structure and class
names only.

- Switch theme: `theme: 'newsprint'` in `site.config.mjs` (or
  `COOKBOOK_THEME=newsprint npm run dev` to try it).
- Tweak: edit the variables at the top of `themes/notebook/theme.css`
  (colours, fonts, sizes, radius, shadows).
![The same recipe in the newsprint theme](docs/theme-newsprint.png)

- New theme: copy `themes/notebook/` to `themes/<name>/`, change it, point
  `site.config.mjs` at it.

## Languages

UI text is in `src/i18n/sk.json` and `src/i18n/en.json`. Every page exists
at `/sk/…` and `/en/…`, and the SK | EN switch in the header goes to the same
page in the other language. `/` sends readers to their saved or browser
language. If a recipe has only one language file, the other language shows it
with a "not translated yet" note. Agent translations are marked
`translation: machine` and show a small note until a person removes the line.

## Deploy

The output is a folder of static files (`dist/`). Any static host works:

| Host | How |
|---|---|
| **Vercel** | "Add New → Project", pick the repo (a private one works on the free plan). It finds Astro; build `npm run build`, output `dist`. Set the environment variable `SITE_URL` to your address, e.g. `https://kucharka.sk`, then add the domain under Settings → Domains. Every push to `main` goes live. `vercel.json` sends the header that keeps pictures out of search engines. |
| **GitHub Pages** | Public repositories only on a free GitHub account. | Push to GitHub, then Settings → Pages → Source: *GitHub Actions*. `.github/workflows/deploy.yml` builds and publishes on every push to `main`. |
| **Netlify** | "Import from Git". `netlify.toml` already says `npm run build` → `dist`. |
| **Cloudflare Pages** | Build command `npm run build`, output directory `dist`. |
| **Anything else** | `npm run build` and upload `dist/`. |

**Search engines.** The site is public to anyone with the link, but asks search
engines not to list it or its pictures: `searchEngines: false` in
`site.config.mjs` puts a robots `noindex` tag on every page, and `vercel.json`
sends the same as a header for images. To be found in search, set it to `true`
and delete the header in `vercel.json`; the build refuses the two out of step.
This is a request that well-behaved crawlers follow, not a lock: anyone with a
link can still open the site.

If the site lives in a sub-folder (e.g. `https://user.github.io/cookbook/`),
build with `BASE_PATH=/cookbook npm run build`. The GitHub workflow does this
for you.

## How it is checked

- `npm run check`: every `recipe.yaml` / `sk.md` / `en.md` is validated (Zod
  schema in `src/lib/content-core.js`). A broken file stops the build with
  its path and field.
- `npm run build` ends with `tools/check-site.mjs`: every recipe folder has
  a page in both languages, every page has its twin in the other language,
  and every internal link and image in `dist/` resolves. With
  `searchEngines: false` every page must carry the robots `noindex` tag.
- `npm test`: the content rules with planted mistakes, the servings scaler
  (worked examples plus properties over generated amounts), and the scaffold.

## What it does not do

- No editing in the browser, no accounts, no comments. Content is edited as files.
- The servings scaler multiplies every amount in an ingredient line. Temperatures, percentages, sizes like `3 cm`, times and the size of each item after `x` / `×` stay as written.
  Numbers inside the text (e.g. "(10 celých)") stay as written.
- HEIC photos have to be converted first (`npm run pages` does it on macOS).
