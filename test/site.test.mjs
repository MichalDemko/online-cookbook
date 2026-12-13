// The link and counterpart checker on a tiny synthetic site: a clean control
// must pass, and each planted defect must fail with a message that names it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, unlinkSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const CHECK = join(process.cwd(), 'tools/check-site.mjs');

function put(root, path, text) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
}
const ROBOTS = '<meta name="robots" content="noindex, nofollow, noimageindex">';
const page = (links) => `<!doctype html><html><head>${ROBOTS}</head><body>${links.map((l) => `<a href="${l}">x</a>`).join('')}<img src="/_astro/a.webp" srcset="/_astro/a.webp 400w, /_astro/b.webp 800w"></body></html>`;

function makeSite() {
  const root = mkdtempSync(join(tmpdir(), 'cookbook-site-'));
  const src = join(root, 'src');
  const dist = join(root, 'dist');
  put(src, 'vercel.json', readFileSync('vercel.json', 'utf8'));
  put(src, 'cookbooks/demo/cookbook.yaml', 'title: { sk: Demo, en: Demo }\n');
  for (const slug of ['polievka', 'kolac']) {
    put(src, `cookbooks/demo/${slug}/recipe.yaml`, 'kind: soup\n');
    put(src, `cookbooks/demo/${slug}/sk.md`, `---\ntitle: ${slug}\n---\n\n1. x\n`);
  }
  put(dist, '_astro/a.webp', 'x');
  put(dist, '_astro/b.webp', 'x');
  for (const l of ['sk', 'en']) {
    const other = l === 'sk' ? 'en' : 'sk';
    put(dist, `${l}/index.html`, page([`/${l}/demo/`, `/${other}/`]));
    put(dist, `${l}/demo/index.html`, page([`/${l}/demo/polievka/`, `/${l}/demo/kolac/`, `/${other}/demo/`]));
    for (const slug of ['polievka', 'kolac']) put(dist, `${l}/demo/${slug}/index.html`, page([`/${l}/demo/`, `/${other}/demo/${slug}/`, `/${l}/demo/${slug}/#original`]));
  }
  return { root, src, dist };
}
const run = (s) => spawnSync('node', [CHECK, s.dist, s.src], { encoding: 'utf8' });

test('control: a complete site passes', () => {
  const s = makeSite();
  try {
    const r = run(s);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /2 recipes × 2 languages/);
  } finally { rmSync(s.root, { recursive: true, force: true }); }
});

test('planted: a recipe page missing in one language fails and names it', () => {
  const s = makeSite();
  try {
    unlinkSync(join(s.dist, 'en/demo/kolac/index.html'));
    const r = run(s);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /missing page for recipe cookbooks\/demo\/kolac: \/en\/demo\/kolac\/index\.html/);
    assert.match(r.stderr, /\/sk\/demo\/kolac\/index\.html has no EN counterpart/);
  } finally { rmSync(s.root, { recursive: true, force: true }); }
});

test('planted: a broken link and a broken srcset image fail', () => {
  const s = makeSite();
  try {
    put(s.dist, 'sk/demo/polievka/index.html', page(['/sk/demo/nie-je/']));
    unlinkSync(join(s.dist, '_astro/b.webp'));
    const r = run(s);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /broken link \/sk\/demo\/nie-je\//);
    assert.match(r.stderr, /broken link \/_astro\/b\.webp/);
  } finally { rmSync(s.root, { recursive: true, force: true }); }
});

test('planted: a new recipe folder that was not built fails', () => {
  const s = makeSite();
  try {
    put(s.src, 'cookbooks/demo/novy/recipe.yaml', 'kind: cake\n');
    put(s.src, 'cookbooks/demo/novy/en.md', '---\ntitle: New\n---\n');
    const r = run(s);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /cookbooks\/demo\/novy: \/sk\/demo\/novy\/index\.html/);
  } finally { rmSync(s.root, { recursive: true, force: true }); }
});

test('planted: missing cookbook page, link outside the base, folder link without index all fail; external links and non-language files pass', () => {
  const s = makeSite();
  try {
    put(s.dist, '404.html', page(['https://example.com/', 'mailto:a@b.c', '#top', '/sk/']));
    let r = run(s);
    assert.equal(r.status, 0, r.stderr);
    unlinkSync(join(s.dist, 'sk/demo/index.html'));
    put(s.dist, 'en/index.html', page(['relative/link/', '/_astro/']));
    r = run(s);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /missing cookbook page \/sk\/demo\//);
    assert.match(r.stderr, /link outside the site base: relative\/link\//);
    assert.match(r.stderr, /broken link \/_astro\//);
  } finally { rmSync(s.root, { recursive: true, force: true }); }
});

test('protocol-relative links pass, non-html files need no twin, existing page images are accepted', () => {
  const s = makeSite();
  try {
    put(s.dist, 'sk/notes.txt', 'x');
    put(s.dist, 'sk/demo/kolac/index.html', page(['//cdn.example.com/x.js', '/sk/demo/']));
    put(s.src, 'cookbooks/demo/pages/IMG_1.jpg', 'x');
    put(s.src, 'cookbooks/demo/kolac/recipe.yaml', 'kind: soup\npages: [IMG_1.jpg]\n');
    const r = run(s);
    assert.equal(r.status, 0, r.stderr);
  } finally { rmSync(s.root, { recursive: true, force: true }); }
});

test('planted: a page without the robots tag fails while search engines are kept out', () => {
  const s = makeSite();
  try {
    put(s.dist, 'en/demo/kolac/index.html', page(['/en/demo/', '/sk/demo/kolac/']).replace(ROBOTS, ''));
    const r = run(s);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /en\/demo\/kolac\/index\.html: no robots noindex tag/);
  } finally {
    rmSync(s.root, { recursive: true, force: true });
  }
});

test('planted: vercel.json without the noindex header fails, so pictures cannot be listed by mistake', () => {
  const s = makeSite();
  try {
    put(s.src, 'vercel.json', '{}\n');
    const r = run(s);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /vercel\.json does not send X-Robots-Tag: noindex/);
  } finally {
    rmSync(s.root, { recursive: true, force: true });
  }
});
