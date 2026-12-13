// Loads everything in cookbooks/ at build time. No list to maintain: Vite's
// import.meta.glob finds every cookbook, recipe and image by convention.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadContent, recipeText, renderMarkdown, creditText } from './content-core.js';
import site from '../../site.config.mjs';

const textFiles = import.meta.glob(['/cookbooks/**/*.yaml', '/cookbooks/**/*.md'], {
  query: '?raw',
  import: 'default',
  eager: true,
});
// Endings must match PHOTO_EXTS in content-core.js; anything else in photos/ fails the build loudly.
const photoFiles = import.meta.glob('/cookbooks/*/*/photos/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP,AVIF,Jpg,Jpeg,Png,Webp,Avif}', {
  import: 'default',
  eager: true,
});
const pageFiles = import.meta.glob('/cookbooks/*/pages/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP}', {
  import: 'default',
  eager: true,
});

/** Every file in every recipe's photos/ folder, read from disk so unsupported ones can be named. */
function listPhotoPaths() {
  const out = [];
  const root = join(process.cwd(), 'cookbooks');
  if (!existsSync(root)) return out;
  for (const cb of readdirSync(root, { withFileTypes: true })) {
    if (!cb.isDirectory()) continue;
    for (const r of readdirSync(join(root, cb.name), { withFileTypes: true })) {
      const dir = join(root, cb.name, r.name, 'photos');
      if (!r.isDirectory() || !existsSync(dir)) continue;
      for (const f of readdirSync(dir)) out.push(`/cookbooks/${cb.name}/${r.name}/photos/${f}`);
    }
  }
  return out;
}

let cache;
export function getContent() {
  if (cache) return cache;
  const content = loadContent(textFiles, new Set(Object.keys(pageFiles)), listPhotoPaths(), (p) => readFileSync(join(process.cwd(), p)));
  for (const w of content.warnings) console.warn(`[cookbook] ${w}`);

  const photosByDir = {};
  for (const [path, img] of Object.entries(photoFiles).sort(([a], [b]) => a.localeCompare(b))) {
    const dir = path.replace(/^\/cookbooks\//, '').replace(/\/photos\/[^/]+$/, '');
    (photosByDir[dir] ??= []).push({ src: img, name: path.split('/').pop() });
  }
  for (const r of content.recipes) {
    r.photos = photosByDir[`${r.cookbook}/${r.slug}`] ?? [];
    r.pageImages = r.pages.map((p) => ({ name: p, src: pageFiles[`/cookbooks/${r.cookbook}/pages/${p}`] }));
  }
  for (const cb of content.cookbooks) {
    cb.recipes = content.recipes.filter((r) => r.cookbook === cb.slug);
  }
  cache = content;
  return content;
}

export function getCookbook(slug) {
  return getContent().cookbooks.find((c) => c.slug === slug);
}

export { recipeText };

/** Recipe body (Markdown) → HTML. Ordered-list items become numbered steps. */
export function renderBody(md) {
  return renderMarkdown(md);
}

/** The credit line as site.config.mjs `credits` says to show it. */
export function credit(recipe) {
  return creditText(recipe.credit, site.credits ?? 'initials');
}

export function tagLabel(slug, lang) {
  const t = getContent().tags[slug];
  return t?.[lang] ?? slug;
}

/** Where on a shared notebook spread this recipe sits: crop shares used by cards and the page viewer. */
export function pageSpot(recipe) {
  const shared = getContent().recipes.filter((x) => x.cookbook === recipe.cookbook && x.pages[0] === recipe.pages[0]);
  const i = shared.indexOf(recipe);
  const spot = shared.length > 1 ? i / (shared.length - 1) : 0.5;
  const fx = spot * 0.42;            // share of width cut on the left
  const fy = (i % 2) * 0.3 + 0.05;   // share of height cut on top
  return { fx, fy, cx: fx + 0.29, cy: fy + 0.29 };
}
