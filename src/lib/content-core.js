// Parses and validates the cookbook files. Pure functions over a map of
// { "/cookbooks/<path>": "<file text>" } so the site (via Vite globs) and the
// `npm run check` script (via fs) share exactly the same rules.

import { Marked } from 'marked';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';

export const LANGS = ['sk', 'en'];
export const KINDS = [
  'soup', 'main', 'side', 'salad', 'bread', 'cake',
  'cookie', 'dessert', 'drink', 'preserve', 'sauce', 'snack',
];
export const STATUSES = ['published', 'needs-check', 'draft'];

const localized = z.object({ sk: z.string().min(1), en: z.string().min(1) });

// .strict(): a misspelt key ("staus", "ingrediens") is an error naming the key, not a silent drop.
export const cookbookSchema = z.object({
  title: localized,
  description: localized.optional(),
  author: z.string().optional(),
  // sample: true marks starter recipes; they stay out of the home page's "recently added".
  sample: z.boolean().optional(),
  order: z.number().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'must be a hex colour like "#1d7a78"').optional(),
}).strict();

const minutes = z.number().int().nonnegative();
export const recipeSchema = z.object({
  kind: z.enum(KINDS),
  tags: z.array(z.string().regex(/^[a-z0-9-]+$/, 'tag slugs are lowercase-with-hyphens')).default([]),
  credit: z.string().optional(),
  servings: z.number().positive().optional(),
  yield: z.string().optional(),
  time: z.object({ prep: minutes.optional(), cook: minutes.optional(), rest: minutes.optional() }).strict().optional(),
  temperature: z.number().optional(),
  pages: z.array(z.string()).default([]),
  status: z.enum(STATUSES).default('published'),
  order: z.number().optional(),
  added: z.union([z.string(), z.date()]).optional(),
}).strict();

export const textSchema = z.object({
  title: z.string().min(1),
  summary: z.string().nullish().transform((v) => v || undefined),
  // empty list items (a blank "- " line) are ignored so a fresh scaffold builds
  ingredients: z
    .array(z.union([z.string(), z.number(), z.null()]))
    .nullish()
    .transform((a) => (a ?? []).filter((x) => x !== null && String(x).trim() !== '').map(String)),
  uncertain: z.array(z.string()).nullish().transform((a) => a ?? []),
  translation: z.enum(['machine', 'human']).optional(),
}).strict();

export const tagsSchema = z.record(z.string(), localized);

export class ContentError extends Error {}

function zodMessage(err) {
  return err.issues.map((i) => `  - ${i.path.join('.') || '(file)'}: ${i.message}`).join('\n');
}

function parseYamlFile(path, text) {
  try {
    return parseYaml(text) ?? {};
  } catch (e) {
    throw new ContentError(`${path}: not valid YAML\n  - ${e.message.split('\n')[0]}`);
  }
}

export function splitFrontmatter(path, text) {
  const m = /^﻿?---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!m) throw new ContentError(`${path}: must start with a front matter block between "---" lines`);
  return { data: parseYamlFile(path, m[1]), body: m[2].trim() };
}

function validate(schema, data, path) {
  const r = schema.safeParse(data);
  if (!r.success) throw new ContentError(`${path}: invalid\n${zodMessage(r.error)}`);
  return r.data;
}

const IGNORED = /(^|\/)[_.]/;

/** Title as it sorts: leading quote marks and brackets ignored, so „Koko“ files under K. */
export const sortTitle = (t) => t.replace(/^[\s„“”"'‚‘’«»(\[]+/u, '');

/** Index letter of a title: first letter without its accent ("Čokoládové" → "C"), "#" for digits. */
export const indexLetter = (t) => {
  const c = sortTitle(t).normalize('NFD').replace(/\p{M}/gu, '').charAt(0).toUpperCase();
  return /[A-Z]/.test(c) ? c : '#';
};

// Photo file endings the site loads. Keep in step with the glob in src/lib/content.js.
export const PHOTO_EXTS = ['jpg', 'jpeg', 'png', 'webp', 'avif', 'JPG', 'JPEG', 'PNG', 'WEBP', 'AVIF', 'Jpg', 'Jpeg', 'Png', 'Webp', 'Avif'];

/**
 * True when image bytes carry an EXIF GPS block (tag 0x8825), wherever the EXIF sits:
 * JPEG APP1, WebP "EXIF" chunk, PNG "eXIf" chunk. Looks for every TIFF header in the file.
 */
export function exifHasGps(b) {
  if (!b || !b.length) return false;
  for (let i = 0; i + 8 < b.length; i++) {
    const le = b[i] === 0x49 && b[i + 1] === 0x49 && b[i + 2] === 0x2a && b[i + 3] === 0;
    const be = b[i] === 0x4d && b[i + 1] === 0x4d && b[i + 2] === 0 && b[i + 3] === 0x2a;
    if (!le && !be) continue;
    const u16 = (o) => (le ? b[o] | (b[o + 1] << 8) : (b[o] << 8) | b[o + 1]);
    const u32 = (o) => (le ? (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0 : ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0);
    const ifd = i + u32(i + 4);
    if (ifd + 2 > b.length) continue;
    const count = u16(ifd);
    if (count === 0 || count > 400 || ifd + 2 + count * 12 > b.length) continue;
    for (let e = 0; e < count; e++) if (u16(ifd + 2 + e * 12) === 0x8825) return true;
  }
  return false;
}

/**
 * A photo the site would not show is an error, never a silent skip. Paths like "/cookbooks/<cb>/<recipe>/photos/<file>".
 * With `readBytes`, a photo that carries a GPS location is an error too: the file in the repository would publish it.
 */
export function photoProblems(paths, readBytes) {
  const out = [];
  for (const path of paths) {
    const name = path.split('/').pop();
    if (name.startsWith('.')) continue; // .DS_Store and friends
    const ext = name.includes('.') ? name.split('.').pop() : '';
    const rel = path.replace(/^\//, '');
    if (!/^(jpe?g|png|webp|avif)$/i.test(ext)) {
      out.push(`${rel}: the site cannot show ".${ext}" photos. Convert it to JPEG, for example on a Mac:\n  sips -s format jpeg "${rel}" --out "${rel.replace(/\.[^./]+$/, '')}.jpg"   (then delete the original)`);
    } else if (!PHOTO_EXTS.includes(ext)) {
      out.push(`${rel}: rename the ending to lowercase ".${ext.toLowerCase()}" so the site picks it up`);
    } else if (readBytes && exifHasGps(readBytes(path))) {
      out.push(`${rel}: the photo carries the GPS location where it was taken. Strip it before committing:\n  npm run photo -- "${rel}"`);
    }
  }
  return out;
}

/**
 * @param {Record<string,string>} files  path → text, paths like "/cookbooks/mama/x/recipe.yaml"
 * @param {Set<string>} existingPages   set of "/cookbooks/<cb>/pages/<file>" that exist
 * @param {string[]} photoPaths         every file in a recipe's photos/ folder, "/cookbooks/<cb>/<recipe>/photos/<file>"
 * @param {(path: string) => Uint8Array} [readPhoto]  reads a photo's bytes, to refuse photos with a GPS location
 * @returns {{cookbooks, recipes, tags, warnings: string[]}}
 */
export function loadContent(files, existingPages = new Set(), photoPaths = [], readPhoto) {
  const errors = [...photoProblems(photoPaths, readPhoto)];
  const warnings = [];
  const attempt = (fn) => {
    try {
      return fn();
    } catch (e) {
      if (e instanceof ContentError) errors.push(e.message);
      else throw e;
    }
  };

  const tags = attempt(() =>
    files['/cookbooks/tags.yaml']
      ? validate(tagsSchema, parseYamlFile('cookbooks/tags.yaml', files['/cookbooks/tags.yaml']), 'cookbooks/tags.yaml')
      : {},
  ) ?? {};

  const cookbooks = new Map();
  for (const [path, text] of Object.entries(files)) {
    const m = /^\/cookbooks\/([^/]+)\/cookbook\.yaml$/.exec(path);
    if (!m || IGNORED.test(m[1])) continue;
    const data = attempt(() => validate(cookbookSchema, parseYamlFile(path.slice(1), text), path.slice(1)));
    if (data) cookbooks.set(m[1], { slug: m[1], ...data });
  }

  const recipeDirs = new Map();
  for (const path of Object.keys(files)) {
    const m = /^\/cookbooks\/([^/]+)\/([^/]+)\/(recipe\.yaml|sk\.md|en\.md)$/.exec(path);
    if (!m || IGNORED.test(m[1]) || IGNORED.test(m[2]) || m[2] === 'pages') continue;
    const key = `${m[1]}/${m[2]}`;
    if (!recipeDirs.has(key)) recipeDirs.set(key, { cookbook: m[1], slug: m[2] });
  }

  const recipes = [];
  for (const [key, { cookbook, slug }] of recipeDirs) {
    const dir = `cookbooks/${key}`;
    if (!cookbooks.has(cookbook)) {
      errors.push(`${dir}: cookbook "${cookbook}" has no cookbooks/${cookbook}/cookbook.yaml`);
      continue;
    }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
      errors.push(`${dir}: folder name must be lowercase ASCII with hyphens (e.g. "vianocne-trubicky")`);
      continue;
    }
    const metaText = files[`/${dir}/recipe.yaml`];
    if (metaText === undefined) {
      errors.push(`${dir}: missing recipe.yaml`);
      continue;
    }
    const meta = attempt(() => validate(recipeSchema, parseYamlFile(`${dir}/recipe.yaml`, metaText), `${dir}/recipe.yaml`));
    const text = {};
    for (const lang of LANGS) {
      const t = files[`/${dir}/${lang}.md`];
      if (t === undefined) continue;
      const parsed = attempt(() => {
        const { data, body } = splitFrontmatter(`${dir}/${lang}.md`, t);
        return { ...validate(textSchema, data, `${dir}/${lang}.md`), body };
      });
      if (parsed) text[lang] = parsed;
    }
    if (!meta) continue;
    const langs = LANGS.filter((l) => text[l]);
    if (langs.length === 0) {
      if (!LANGS.some((l) => files[`/${dir}/${l}.md`] !== undefined))
        errors.push(`${dir}: needs at least one of sk.md / en.md`);
      continue;
    }
    for (const l of LANGS) if (!text[l]) warnings.push(`${dir}: no ${l}.md, the ${l.toUpperCase()} page shows the ${langs[0].toUpperCase()} text`);
    for (const tag of meta.tags) if (!tags[tag]) warnings.push(`${dir}: tag "${tag}" is not in cookbooks/tags.yaml`);
    for (const p of meta.pages) {
      if (!existingPages.has(`/cookbooks/${cookbook}/pages/${p}`))
        errors.push(`${dir}/recipe.yaml: pages: "${p}" not found in cookbooks/${cookbook}/pages/`);
    }
    const anyUncertain = langs.some((l) => text[l].uncertain.length > 0);
    if (anyUncertain && meta.status === 'published')
      warnings.push(`${dir}: has "uncertain" notes but status is published (use needs-check)`);
    if (meta.status === 'draft') continue;
    recipes.push({ cookbook, slug, dir, ...meta, text, langs });
  }

  if (errors.length) {
    throw new ContentError(
      `Cookbook content has ${errors.length} problem(s):\n\n${errors.join('\n\n')}\n\nSee agents/recipe-format.md for the format.`,
    );
  }

  const cbList = [...cookbooks.values()].sort(
    (a, b) => (a.order ?? 999) - (b.order ?? 999) || a.slug.localeCompare(b.slug),
  );
  recipes.sort(
    (a, b) =>
      a.cookbook.localeCompare(b.cookbook) ||
      (a.order ?? 1e9) - (b.order ?? 1e9) ||
      sortTitle(a.text[a.langs[0]].title).localeCompare(sortTitle(b.text[b.langs[0]].title), 'sk'),
  );
  return { cookbooks: cbList, recipes, tags, warnings };
}

/** Text of a recipe in `lang`, falling back to the other language. */
export function recipeText(recipe, lang) {
  if (recipe.text[lang]) return { ...recipe.text[lang], lang, fallback: false };
  const other = recipe.langs[0];
  return { ...recipe.text[other], lang: other, fallback: true };
}

// Recipes need no raw HTML. Any HTML in a recipe file (for example from a PDF an agent
// converted) is escaped and shown as text, so it can never run on the page.
const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const safeMarked = new Marked({ async: false, gfm: true, breaks: false, renderer: { html: ({ text }) => escapeHtml(text) } });
export function renderMarkdown(md) {
  return safeMarked.parse(md ?? '');
}

/**
 * How a credit is shown. 'full' as written; 'initials' turns "Name Surname" (or "Name Surn.")
 * into "Name S." for each comma-separated person, leaving anything else ("Dánsky klub", "Mama") as is;
 * false hides it.
 */
export function creditText(credit, mode = 'initials') {
  if (!credit || mode === false) return null;
  if (mode === 'full') return credit;
  return credit
    .split(/\s*,\s*/)
    .map((p) => p.replace(/^(\p{Lu}\p{Ll}+)\s+(\p{Lu})\p{L}*\.?$/u, '$1 $2.'))
    .join(', ');
}
