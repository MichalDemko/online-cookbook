#!/usr/bin/env node
// Create an empty recipe folder that already builds.
//   npm run new -- <cookbook> "Názov receptu" [--kind cake] [--lang sk] [--slug folder-name]
// The recipe starts as a draft (not on the site) until you set status: published.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { KINDS } from '../src/lib/content-core.js';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args.splice(i, 2)[1] : def;
};
const kind = opt('kind', 'main');
const lang = opt('lang', 'sk');
const slugArg = opt('slug', '');
const [cookbook, title] = args;

if (!cookbook || !title) {
  console.error('usage: npm run new -- <cookbook> "Recipe title" [--kind cake] [--lang sk|en] [--slug folder-name]');
  process.exit(2);
}
if (!KINDS.includes(kind)) {
  console.error(`--kind must be one of: ${KINDS.join(', ')}`);
  process.exit(2);
}
const cbDir = join('cookbooks', cookbook);
if (!existsSync(join(cbDir, 'cookbook.yaml'))) {
  console.error(`${cbDir}/cookbook.yaml does not exist — create the cookbook first (see agents/recipe-format.md)`);
  process.exit(1);
}
export const slugify = (s) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const baseSlug = slugify(slugArg || title);
if (!baseSlug) {
  console.error(`"${title}" gives no folder name in Latin letters. Add one: --slug korejske-palacinky`);
  process.exit(2);
}
let slug = baseSlug;
let n = 2;
while (existsSync(join(cbDir, slug))) slug = `${baseSlug}-${n++}`;
const dir = join(cbDir, slug);
mkdirSync(join(dir, 'photos'), { recursive: true });
const today = new Date().toISOString().slice(0, 10);
writeFileSync(join(dir, 'recipe.yaml'), `kind: ${kind}\ntags: []\n# servings: 4\n# time: { prep: 20, cook: 30 }\n# draft = not on the site yet. Change to published (or needs-check) when the recipe is filled in.\nstatus: draft\nadded: ${today}\n`);
const other = lang === 'sk' ? 'en' : 'sk';
// Only the language being written. A missing translation shows the original with a note;
// an empty second file would publish a blank page.
writeFileSync(
  join(dir, `${lang}.md`),
  `---\ntitle: ${JSON.stringify(title)}\nsummary: \ningredients:\n  - \n---\n\n1. \n`,
);
writeFileSync(join(dir, 'photos', '.gitkeep'), '');
console.log(`created ${dir}/\n  recipe.yaml  ${lang}.md  photos/\nFill in ${lang}.md, drop food photos into photos/, then set status: published in recipe.yaml.\nAdd ${other}.md when there is a translation (see agents/translate.md).\nIt stays off the site while it says status: draft. Preview: npm run dev`);
