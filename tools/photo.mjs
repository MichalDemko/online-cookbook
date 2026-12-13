#!/usr/bin/env node
// Make a phone photo safe to commit: turn it upright, convert HEIC to JPEG, cap it at
// 2400 px and drop all metadata (GPS location, camera, time). The site build strips
// metadata from what it publishes, but the file in photos/ is what goes into git.
//   npm run photo -- cookbooks/mama/bublanina/photos/IMG_1234.HEIC [more files...]
//   npm run photo -- cookbooks/mama/bublanina            (every photo in its photos/ folder)
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { tmpdir } from 'node:os';
import sharp from 'sharp';

const args = process.argv.slice(2);
if (!args.length) {
  console.error('usage: npm run photo -- <photo file or recipe folder>...');
  process.exit(2);
}
const files = args.flatMap((a) => {
  if (!existsSync(a)) { console.error(`not found: ${a}`); process.exit(1); }
  if (!statSync(a).isDirectory()) return [a];
  const dir = existsSync(join(a, 'photos')) ? join(a, 'photos') : a;
  return readdirSync(dir).filter((f) => !f.startsWith('.')).map((f) => join(dir, f));
});

for (const file of files) {
  let src = file;
  let tmp;
  if (/\.(heic|heif)$/i.test(file)) {
    tmp = join(tmpdir(), `${basename(file, extname(file))}-${process.pid}.jpg`);
    try {
      execFileSync('sips', ['-s', 'format', 'jpeg', file, '--out', tmp], { stdio: 'ignore' });
    } catch {
      execFileSync('heif-convert', [file, tmp], { stdio: 'ignore' });
    }
    src = tmp;
  }
  const out = join(dirname(file), `${basename(file, extname(file))}.jpg`);
  const next = `${out}.tmp`;
  // sharp keeps no metadata unless asked to; .rotate() applies the phone's orientation first
  await sharp(src).rotate().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 86, mozjpeg: true }).toFile(next);
  if (tmp) rmSync(tmp, { force: true });
  if (out !== file) rmSync(file);
  renameSync(next, out);
  console.log(`${out}  upright, metadata removed`);
}
