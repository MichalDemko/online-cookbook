#!/usr/bin/env node
// Checks the built site in dist/ (runs automatically after `npm run build`):
//   1. every recipe folder in cookbooks/ has a page in every language
//   2. every page under /<lang>/ has a counterpart under every other language
//   3. every internal link, image and srcset entry resolves to a file
//   4. every page carries the robots noindex tag exactly when searchEngines is false, and
//      vercel.json agrees
// Exit 1 with a list of problems when anything is missing.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import site from '../site.config.mjs';
import { loadContent } from '../src/lib/content-core.js';

const dist = resolve(process.argv[2] ?? 'dist');
const root = resolve(process.argv[3] ?? '.');
const base = (site.base ?? '/').replace(/\/?$/, '/');
const langs = site.languages;
const problems = [];

if (!existsSync(dist)) {
  console.error(`check-site: ${dist} does not exist, run the build first`);
  process.exit(2);
}

// --- collect built html files
const htmlFiles = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else if (name.endsWith('.html')) htmlFiles.push('/' + relative(dist, full).split('\\').join('/'));
  }
})(dist);
const htmlSet = new Set(htmlFiles);

// --- 1. recipe folders → pages
const files = {};
const pages = new Set();
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const rel = '/' + relative(root, full).split('\\').join('/');
    if (statSync(full).isDirectory()) walk(full);
    else if (/\.(ya?ml|md)$/.test(name)) files[rel] = readFileSync(full, 'utf8');
    else if (/\/pages\/[^/]+$/.test(rel)) pages.add(rel);
  }
})(join(root, 'cookbooks'));
const { recipes, cookbooks } = loadContent(files, pages);
for (const r of recipes) {
  for (const l of langs) {
    const p = `/${l}/${r.cookbook}/${r.slug}/index.html`;
    if (!htmlSet.has(p)) problems.push(`missing page for recipe ${r.dir}: ${p}`);
  }
}
for (const cb of cookbooks) {
  for (const l of langs) if (!htmlSet.has(`/${l}/${cb.slug}/index.html`)) problems.push(`missing cookbook page /${l}/${cb.slug}/`);
}

// --- 2. language counterparts
for (const f of htmlFiles) {
  const [, first, ...rest] = f.split('/');
  if (!langs.includes(first)) continue;
  for (const l of langs) {
    if (l === first) continue;
    const twin = `/${[l, ...rest].join('/')}`;
    if (!htmlSet.has(twin)) problems.push(`${f} has no ${l.toUpperCase()} counterpart ${twin}`);
  }
}

// --- 3. internal links and images
function resolveUrl(u) {
  if (!u.startsWith(base)) return null; // external or relative-to-other base
  let p = decodeURI(u.slice(base.length - 1).split('#')[0].split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  return p;
}
// Hidden from search engines (site.config.mjs searchEngines: false): every page says so, and
// vercel.json sends the same header for pictures. Public: neither does. Never half of each.
const hidden = site.searchEngines === false;
const robotsTag = /<meta name="robots" content="noindex/;
let vercelHides = false;
if (existsSync(join(root, 'vercel.json'))) {
  vercelHides = /"X-Robots-Tag"[^}]*noindex/.test(readFileSync(join(root, 'vercel.json'), 'utf8'));
}
if (hidden !== vercelHides) {
  problems.push(hidden
    ? 'site.config.mjs says searchEngines: false, but vercel.json does not send X-Robots-Tag: noindex, so pictures could still be listed'
    : 'site.config.mjs lets search engines in, but vercel.json still sends X-Robots-Tag: noindex; delete that header');
}
for (const f of htmlFiles) {
  const tagged = robotsTag.test(readFileSync(join(dist, f), 'utf8'));
  if (hidden && !tagged) problems.push(`${f}: no robots noindex tag, though searchEngines is false`);
  if (!hidden && tagged) problems.push(`${f}: robots noindex tag, though searchEngines is not false`);
}

let checked = 0;
const attr = /\s(?:href|src)="([^"]+)"|\ssrcset="([^"]+)"/g;
for (const f of htmlFiles) {
  const html = readFileSync(join(dist, f), 'utf8');
  const urls = [];
  for (const m of html.matchAll(attr)) {
    if (m[1]) urls.push(m[1]);
    else urls.push(...m[2].split(',').map((s) => s.trim().split(/\s+/)[0]));
  }
  for (const u of urls) {
    if (/^(https?:|mailto:|tel:|data:|#|javascript:)/.test(u) || u.startsWith('//')) continue;
    const p = resolveUrl(u.replaceAll('&amp;', '&'));
    if (p === null) {
      problems.push(`${f}: link outside the site base: ${u}`);
      continue;
    }
    checked++;
    if (!existsSync(join(dist, p))) problems.push(`${f}: broken link ${u}`);
  }
}

if (problems.length) {
  console.error(`check-site: ${problems.length} problem(s)\n` + [...new Set(problems)].slice(0, 60).map((p) => `  - ${p}`).join('\n'));
  process.exit(1);
}
console.log(
  `check-site: ok — ${recipes.length} recipes × ${langs.length} languages, ${htmlFiles.length} pages, ${checked} internal links/images resolve`,
);
