#!/usr/bin/env node
// Turn raw photos/scans of a cookbook into web-ready page images.
//
//   npm run pages -- <source-dir> <cookbook> [--split] [--max 1800]
//
//   <source-dir>  folder with .heic/.jpg/.jpeg/.png/.webp files (read only)
//   <cookbook>    target cookbook folder name, e.g. "mama"
//   --split       each photo is an open book (two pages); cut it at the spine
//                 into <name>-L.jpg and <name>-R.jpg
//   --max N       longest side in pixels (default 1800)
//   --rotate DEG=NAME[,NAME…]   turn sideways photos upright, e.g.
//                 --rotate 270=IMG_0100,IMG_0101  (90 = clockwise, 270 = counter-clockwise)
//                 NAME may be a range: IMG_0087..IMG_0125. Repeat the flag for other angles.
//
// Output goes to cookbooks/<cookbook>/pages/. Metadata (GPS, camera) is
// stripped. HEIC needs macOS `sips` (built in) or `heif-convert` (libheif).

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, extname, join, resolve } from 'node:path';
import sharp from 'sharp';

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--')));
const positional = args.filter((a, i) => !a.startsWith('--') && !['--max', '--rotate'].includes(args[i - 1]));
const rotation = {};
args.forEach((a, i) => {
  if (a !== '--rotate') return;
  const [deg, list] = String(args[i + 1] ?? '').split('=');
  for (const item of (list ?? '').split(',').filter(Boolean)) {
    const range = /^(.*?)(\d+)\.\.(?:.*?)(\d+)$/.exec(item);
    if (range) {
      const [, prefix, from, to] = range;
      for (let n = Number(from); n <= Number(to); n++) rotation[prefix + String(n).padStart(from.length, '0')] = Number(deg);
    } else rotation[item] = Number(deg);
  }
});
const maxIdx = args.indexOf('--max');
const MAX = maxIdx >= 0 ? Number(args[maxIdx + 1]) : 1800;
const [srcDir, cookbook] = positional;

if (!srcDir || !cookbook) {
  console.error('usage: npm run pages -- <source-dir> <cookbook> [--split] [--max 1800]');
  process.exit(2);
}

const outDir = resolve('cookbooks', cookbook, 'pages');
mkdirSync(outDir, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'cookbook-pages-'));

function toReadable(file) {
  const ext = extname(file).toLowerCase();
  if (ext !== '.heic' && ext !== '.heif') return file;
  const out = join(tmp, basename(file, extname(file)) + '.jpg');
  try {
    execFileSync('sips', ['-s', 'format', 'jpeg', file, '--out', out], { stdio: 'ignore' });
  } catch {
    try {
      execFileSync('heif-convert', [file, out], { stdio: 'ignore' });
    } catch {
      throw new Error(`cannot convert ${file}: install libheif (heif-convert) or run on macOS`);
    }
  }
  return out;
}

// Find the book spine: the darkest vertical band between 38% and 62% of the width.
async function findSpine(img) {
  const W = 400;
  const { data, info } = await img
    .clone()
    .resize({ width: W })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const cols = new Float64Array(info.width);
  for (let y = Math.floor(info.height * 0.15); y < info.height * 0.85; y++) {
    for (let x = 0; x < info.width; x++) cols[x] += data[y * info.width + x];
  }
  let best = Math.round(info.width / 2);
  let bestVal = Infinity;
  for (let x = Math.floor(info.width * 0.38); x < info.width * 0.62; x++) {
    const v = (cols[x - 1] + cols[x] + cols[x + 1]) / 3;
    if (v < bestVal) {
      bestVal = v;
      best = x;
    }
  }
  return best / info.width;
}

const files = readdirSync(srcDir)
  .filter((f) => /\.(heic|heif|jpe?g|png|webp)$/i.test(f))
  .sort();

let written = 0;
for (const f of files) {
  const name = basename(f, extname(f));
  const readable = toReadable(join(srcDir, f));
  // apply EXIF orientation (and any --rotate), then drop metadata
  const upright = await sharp(readable).rotate().toBuffer();
  const base = rotation[name] ? sharp(await sharp(upright).rotate(rotation[name]).toBuffer()) : sharp(upright);
  const { width, height } = await base.clone().toBuffer({ resolveWithObject: true }).then((r) => r.info);
  const save = (pipe, suffix) =>
    pipe
      .resize({ width: MAX, height: MAX, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 82, mozjpeg: true })
      .toFile(join(outDir, `${name}${suffix}.jpg`));

  if (flags.has('--split')) {
    const spine = await findSpine(base);
    const cut = Math.round(width * spine);
    const overlap = Math.round(width * 0.015);
    await save(base.clone().extract({ left: 0, top: 0, width: cut + overlap, height }), '-L');
    await save(
      base.clone().extract({ left: cut - overlap, top: 0, width: width - cut + overlap, height }),
      '-R',
    );
    written += 2;
    console.log(`${f} → ${name}-L.jpg, ${name}-R.jpg (spine at ${(spine * 100).toFixed(1)}%)`);
  } else {
    await save(base.clone(), '');
    written += 1;
    console.log(`${f} → ${name}.jpg${rotation[name] ? ` (rotated ${rotation[name]}°)` : ''}`);
  }
}
rmSync(tmp, { recursive: true, force: true });
console.log(`\n${written} page image(s) in ${outDir}`);
if (!existsSync(outDir)) process.exit(1);
