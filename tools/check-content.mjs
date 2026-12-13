#!/usr/bin/env node
// Validate every file in cookbooks/ with the same rules the site build uses.
//   npm run check            → exit 0 when the content is valid
//   npm run check -- <root>  → check another folder that holds a cookbooks/ dir
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { ContentError, loadContent } from '../src/lib/content-core.js';

const root = resolve(process.argv[2] ?? '.');
const base = join(root, 'cookbooks');
const files = {};
const pages = new Set();
const photos = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const rel = '/' + relative(root, full).split('\\').join('/');
    if (statSync(full).isDirectory()) walk(full);
    else if (/\.(ya?ml|md)$/.test(name)) files[rel] = readFileSync(full, 'utf8');
    else if (/\/pages\/[^/]+$/.test(rel)) pages.add(rel);
    else if (/^\/cookbooks\/[^/]+\/[^/]+\/photos\/[^/]+$/.test(rel)) photos.push(rel);
  }
}
walk(base);

try {
  const { cookbooks, recipes, warnings } = loadContent(files, pages, photos, (p) => readFileSync(join(root, p)));
  for (const w of warnings) console.warn(`warning: ${w}`);
  const needs = recipes.filter((r) => r.status === 'needs-check').length;
  console.log(
    `ok: ${cookbooks.length} cookbook(s), ${recipes.length} recipe(s)` +
      (needs ? `, ${needs} marked needs-check` : '') +
      (warnings.length ? `, ${warnings.length} warning(s)` : ''),
  );
} catch (e) {
  if (e instanceof ContentError) {
    console.error(e.message);
    process.exit(1);
  }
  throw e;
}
