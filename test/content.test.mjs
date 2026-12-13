import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadContent, ContentError, recipeText, PHOTO_EXTS, KINDS, renderMarkdown, sortTitle, indexLetter, exifHasGps, creditText } from '../src/lib/content-core.js';

const cookbook = { '/cookbooks/demo/cookbook.yaml': 'title: { sk: Demo, en: Demo }\n' };
const good = {
  ...cookbook,
  '/cookbooks/demo/polievka/recipe.yaml': 'kind: soup\n',
  '/cookbooks/demo/polievka/sk.md': '---\ntitle: Polievka\ningredients:\n  - 1 l vody\n---\n\n1. Uvariť.\n',
  '/cookbooks/demo/polievka/en.md': '---\ntitle: Soup\n---\n\n1. Cook.\n',
};

test('a clean recipe folder loads', () => {
  const { recipes, cookbooks } = loadContent(good);
  assert.equal(cookbooks.length, 1);
  assert.equal(recipes.length, 1);
  assert.deepEqual(recipes[0].langs, ['sk', 'en']);
});

test('planted: a recipe with no title fails and names the folder and field', () => {
  const bad = { ...good, '/cookbooks/demo/polievka/sk.md': '---\ningredients: []\n---\n\n1. x\n' };
  assert.throws(() => loadContent(bad), (e) => e instanceof ContentError && /cookbooks\/demo\/polievka\/sk\.md/.test(e.message) && /title/.test(e.message));
});

test('planted: unknown kind, missing recipe.yaml, bad folder name, missing page all fail', () => {
  assert.throws(() => loadContent({ ...good, '/cookbooks/demo/polievka/recipe.yaml': 'kind: pizza\n' }), /kind/);
  const noMeta = { ...good };
  delete noMeta['/cookbooks/demo/polievka/recipe.yaml'];
  assert.throws(() => loadContent(noMeta), /missing recipe\.yaml/);
  assert.throws(() => loadContent({ ...cookbook, '/cookbooks/demo/Zlá Polievka/recipe.yaml': 'kind: soup\n', '/cookbooks/demo/Zlá Polievka/sk.md': '---\ntitle: x\n---\n' }), /folder name/);
  assert.throws(() => loadContent({ ...good, '/cookbooks/demo/polievka/recipe.yaml': 'kind: soup\npages: [IMG_1.jpg]\n' }), /IMG_1\.jpg/);
});

test('missing translation falls back to the other language with a flag', () => {
  const only = { ...good };
  delete only['/cookbooks/demo/polievka/en.md'];
  const { recipes, warnings } = loadContent(only);
  const en = recipeText(recipes[0], 'en');
  assert.equal(en.fallback, true);
  assert.equal(en.title, 'Polievka');
  assert.ok(warnings.some((w) => /no en\.md/.test(w)));
});

test('drafts and _folders are not published', () => {
  const r = loadContent({ ...good, '/cookbooks/demo/polievka/recipe.yaml': 'kind: soup\nstatus: draft\n', '/cookbooks/demo/_wip/recipe.yaml': 'kind: soup\n' });
  assert.equal(r.recipes.length, 0);
});

test('the real cookbooks/ folder is valid', () => {
  const out = execFileSync('node', ['tools/check-content.mjs'], { encoding: 'utf8' });
  assert.match(out, /^ok: \d+ cookbook/m);
});

test('npm run new creates a folder that passes the check', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cookbook-new-'));
  try {
    cpSync('cookbooks/asian', join(dir, 'cookbooks/asian'), { recursive: true });
    cpSync('cookbooks/tags.yaml', join(dir, 'cookbooks/tags.yaml'));
    execFileSync('node', [join(process.cwd(), 'tools/new-recipe.mjs'), 'asian', 'Kórejské palacinky', '--kind', 'snack'], { cwd: dir });
    const out = execFileSync('node', [join(process.cwd(), 'tools/check-content.mjs'), dir], { encoding: 'utf8' });
    assert.match(out, /ok: 1 cookbook\(s\), 5 recipe/, 'a fresh scaffold is a draft, not on the site yet');
    assert.match(readFileSync(join(dir, 'cookbooks/asian/korejske-palacinky/sk.md'), 'utf8'), /title: "Kórejské palacinky"/);
    assert.match(readFileSync(join(dir, 'cookbooks/asian/korejske-palacinky/recipe.yaml'), 'utf8'), /^status: draft$/m);
    assert.equal(existsSync(join(dir, 'cookbooks/asian/korejske-palacinky/en.md')), false, 'no blank second language file');
    // a title with no Latin letters needs --slug, and never makes a "-2" folder
    const r = spawnSync('node', [join(process.cwd(), 'tools/new-recipe.mjs'), 'asian', '餃子'], { cwd: dir, encoding: 'utf8' });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /--slug/);
    execFileSync('node', [join(process.cwd(), 'tools/new-recipe.mjs'), 'asian', '餃子', '--slug', 'gyoza-domace'], { cwd: dir });
    const out2 = execFileSync('node', [join(process.cwd(), 'tools/check-content.mjs'), dir], { encoding: 'utf8' });
    assert.match(out2, /ok: 1 cookbook\(s\), 5 recipe/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('property: any mix of valid and broken folders either loads all valid ones or throws naming every broken one', () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  for (let round = 0; round < 200; round++) {
    const files = { ...cookbook };
    const broken = [];
    const n = 1 + Math.floor(rnd() * 12);
    for (let i = 0; i < n; i++) {
      const dir = `/cookbooks/demo/r${i}`;
      const fault = rnd() < 0.25 ? Math.floor(rnd() * 3) : -1;
      files[`${dir}/recipe.yaml`] = fault === 0 ? 'kind: nope\n' : 'kind: cake\n';
      files[`${dir}/sk.md`] = fault === 1 ? '---\nsummary: no title\n---\n' : `---\ntitle: R${i}\n---\n1. x\n`;
      if (fault === 2) files[`${dir}/en.md`] = 'no front matter at all';
      if (fault >= 0) broken.push(`cookbooks/demo/r${i}/`);
    }
    if (broken.length === 0) {
      assert.equal(loadContent(files).recipes.length, n);
    } else {
      assert.throws(() => loadContent(files), (e) => e instanceof ContentError && broken.every((b) => e.message.includes(b)));
    }
  }
});

test('schema details: every kind, defaults, empty titles, front matter, ignored pages/ folder, uncertain warning, ordering', async () => {
  const { KINDS } = await import('../src/lib/content-core.js');
  for (const kind of KINDS) {
    const r = loadContent({ ...good, '/cookbooks/demo/polievka/recipe.yaml': `kind: ${kind}\n` });
    assert.equal(r.recipes[0].kind, kind);
  }
  assert.equal(loadContent(good).recipes[0].status, 'published');
  assert.throws(() => loadContent({ ...good, '/cookbooks/demo/cookbook.yaml': 'title: { sk: "", en: Demo }\n' }), /title\.sk/);
  assert.throws(() => loadContent({ ...good, '/cookbooks/demo/polievka/sk.md': 'title: no fences\n' }), /front matter/);
  assert.equal(loadContent({ ...good, '/cookbooks/demo/pages/recipe.yaml': 'kind: soup\n' }).recipes.length, 1);
  const unsure = loadContent({ ...good, '/cookbooks/demo/polievka/sk.md': '---\ntitle: P\nuncertain: ["x"]\n---\n' });
  assert.ok(unsure.warnings.some((w) => /uncertain/.test(w)));
  const fine = loadContent({ ...good, '/cookbooks/demo/polievka/recipe.yaml': 'kind: soup\nstatus: needs-check\n', '/cookbooks/demo/polievka/sk.md': '---\ntitle: P\nuncertain: ["x"]\n---\n' });
  assert.ok(!fine.warnings.some((w) => /uncertain/.test(w)));
  const translation = loadContent({ ...good, '/cookbooks/demo/polievka/en.md': '---\ntitle: S\ntranslation: human\n---\n' });
  assert.equal(translation.recipes[0].text.en.translation, 'human');
  const blank = loadContent({ ...good, '/cookbooks/demo/polievka/sk.md': '---\ntitle: P\nsummary:\ningredients:\n  -\n  - "  "\n  - 2 vajcia\n---\n' });
  assert.deepEqual(blank.recipes[0].text.sk.ingredients, ['2 vajcia']);
  assert.equal(blank.recipes[0].text.sk.summary, undefined);
  // ordering: cookbooks by order then slug, recipes by order then Slovak title
  const multi = loadContent({
    '/cookbooks/b/cookbook.yaml': 'title: { sk: B, en: B }\norder: 1\n',
    '/cookbooks/a/cookbook.yaml': 'title: { sk: A, en: A }\norder: 2\n',
    '/cookbooks/c/cookbook.yaml': 'title: { sk: C, en: C }\n',
    '/cookbooks/b/z/recipe.yaml': 'kind: soup\n', '/cookbooks/b/z/sk.md': '---\ntitle: Žemle\n---\n',
    '/cookbooks/b/y/recipe.yaml': 'kind: soup\norder: 1\n', '/cookbooks/b/y/sk.md': '---\ntitle: Zzz\n---\n',
    '/cookbooks/b/x/recipe.yaml': 'kind: soup\n', '/cookbooks/b/x/sk.md': '---\ntitle: Čaj\n---\n',
    '/cookbooks/b/w/recipe.yaml': 'kind: soup\n', '/cookbooks/b/w/sk.md': '---\ntitle: Cesto\n---\n',
  });
  assert.deepEqual(multi.cookbooks.map((c) => c.slug), ['b', 'a', 'c']);
  assert.deepEqual(multi.recipes.map((r) => r.slug), ['y', 'w', 'x', 'z']);
});

test('more planted faults: invalid YAML, recipe.yaml alone, ignored _cookbook', () => {
  assert.throws(() => loadContent({ ...good, '/cookbooks/demo/polievka/recipe.yaml': 'kind: [soup\n' }), /not valid YAML/);
  const alone = { ...cookbook, '/cookbooks/demo/solo/recipe.yaml': 'kind: soup\n' };
  assert.throws(() => loadContent(alone), /needs at least one of sk\.md \/ en\.md/);
  const hidden = { ...good, '/cookbooks/_wip/cookbook.yaml': 'title: nope\n' };
  assert.equal(loadContent(hidden).cookbooks.length, 1);
});

test('planted: a misspelt key fails and names the key (no silent drop)', () => {
  const typo = (path, text) => assert.throws(() => loadContent({ ...good, [path]: text }), (e) => e instanceof ContentError && e.message.includes(path.slice(1)) && /staus|ingrediens|autor|prpe/.test(e.message));
  typo('/cookbooks/demo/polievka/recipe.yaml', 'kind: soup\nstaus: draft\n');
  typo('/cookbooks/demo/polievka/sk.md', '---\ntitle: Polievka\ningrediens:\n  - 1 l vody\n---\n');
  typo('/cookbooks/demo/cookbook.yaml', 'title: { sk: Demo, en: Demo }\nautor: Mama\n');
  typo('/cookbooks/demo/polievka/recipe.yaml', 'kind: soup\ntime: { prpe: 10 }\n');
});

test('planted: a photo the site cannot show fails with the path and how to convert; supported and hidden files pass', () => {
  const p = (f) => `/cookbooks/demo/polievka/photos/${f}`;
  assert.throws(() => loadContent(good, new Set(), [p('IMG_1234.HEIC')]), (e) => e instanceof ContentError && /photos\/IMG_1234\.HEIC/.test(e.message) && /sips -s format jpeg/.test(e.message));
  assert.throws(() => loadContent(good, new Set(), [p('a.gif')]), /cannot show "\.gif"/);
  assert.throws(() => loadContent(good, new Set(), [p('b.jPg')]), /rename the ending to lowercase "\.jpg"/);
  assert.throws(() => loadContent(good, new Set(), [p('noext')]), /cannot show/);
  assert.equal(loadContent(good, new Set(), [p('01.jpg'), p('02.JPG'), p('03.webp'), p('04.Jpeg'), p('.DS_Store')]).recipes.length, 1);
});

test('every photo ending the site loads is accepted, and the build glob lists exactly those endings', () => {
  const want = ['jpg', 'jpeg', 'png', 'webp', 'avif', 'JPG', 'JPEG', 'PNG', 'WEBP', 'AVIF', 'Jpg', 'Jpeg', 'Png', 'Webp', 'Avif'];
  assert.deepEqual([...PHOTO_EXTS].sort(), [...want].sort());
  for (const ext of want) assert.equal(loadContent(good, new Set(), [`/cookbooks/demo/polievka/photos/a.${ext}`]).recipes.length, 1, ext);
  const glob = /photos\/\*\.\{([^}]+)\}/.exec(readFileSync('src/lib/content.js', 'utf8'))[1].split(',');
  assert.deepEqual([...glob].sort(), [...want].sort(), 'src/lib/content.js photo glob and PHOTO_EXTS differ');
});

test('every recipe kind is accepted', () => {
  assert.equal(KINDS.length, 12);
  for (const k of ['soup', 'main', 'side', 'salad', 'bread', 'cake', 'cookie', 'dessert', 'drink', 'preserve', 'sauce', 'snack']) {
    assert.equal(loadContent({ ...good, '/cookbooks/demo/polievka/recipe.yaml': `kind: ${k}\n` }).recipes[0].kind, k);
  }
});

test('planted: HTML in a recipe body is shown as text, never run; Markdown still works', () => {
  const html = renderMarkdown('1. Mix **well** <script>alert(1)</script> <img src=x onerror=alert(2)>\n\n<div onclick="x()">hi</div>\n\n2. Bake at 180 °C & cool');
  assert.doesNotMatch(html, /<script|<img|<div/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /<strong>well<\/strong>/);
  assert.match(html, /<ol start="2">/);
  assert.equal(renderMarkdown(undefined), '');
});

test('titles sort and index without leading quote marks; accents file under the base letter', () => {
  assert.equal(sortTitle('„Koko“ guľky'), 'Koko“ guľky');
  assert.equal(sortTitle('"Bonty"'), 'Bonty"');
  assert.equal(indexLetter('„Hriatô“'), 'H');
  assert.equal(indexLetter('Čokoládové rezy'), 'C');
  assert.equal(indexLetter('žabky'), 'Z');
  assert.equal(indexLetter('15-vajcový koláč'), '#');
  const files = { ...cookbook };
  for (const [slug, title] of [['a', '„Koko“'], ['b', 'Bábovka'], ['c', 'Lokše']]) {
    files[`/cookbooks/demo/${slug}/recipe.yaml`] = 'kind: cake\n';
    files[`/cookbooks/demo/${slug}/sk.md`] = `---\ntitle: ${JSON.stringify(title)}\n---\n`;
  }
  assert.deepEqual(loadContent(files).recipes.map((r) => r.slug), ['b', 'a', 'c']);
});

test('planted: a photo carrying a GPS location fails and names the file; npm run photo makes it safe', async () => {
  const { default: sharp } = await import('sharp');
  const base = sharp({ create: { width: 40, height: 30, channels: 3, background: '#c33' } });
  const gps = await base.clone().jpeg().withExif({ IFD0: { Make: 'Phone' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '48/1 34/1 0/1' } }).toBuffer();
  const noGps = await base.clone().jpeg().withExif({ IFD0: { Make: 'Phone' } }).toBuffer();
  const plain = await base.clone().jpeg().toBuffer();
  const webpGps = await base.clone().webp().withExif({ IFD3: { GPSLatitudeRef: 'N' } }).toBuffer();
  assert.equal(exifHasGps(gps), true);
  assert.equal(exifHasGps(webpGps), true);
  assert.equal(exifHasGps(noGps), false);
  assert.equal(exifHasGps(plain), false);
  assert.equal(exifHasGps(new Uint8Array(0)), false);
  const photo = '/cookbooks/demo/polievka/photos/01.jpg';
  assert.throws(() => loadContent(good, new Set(), [photo], () => gps), (e) => e instanceof ContentError && /photos\/01\.jpg: the photo carries the GPS location/.test(e.message) && /npm run photo/.test(e.message));
  assert.equal(loadContent(good, new Set(), [photo], () => noGps).recipes.length, 1);

  const dir = mkdtempSync(join(tmpdir(), 'cookbook-photo-'));
  try {
    writeFileSync(join(dir, '01.jpg'), gps);
    execFileSync('node', [join(process.cwd(), 'tools/photo.mjs'), join(dir, '01.jpg')]);
    assert.equal(exifHasGps(readFileSync(join(dir, '01.jpg'))), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('credits: surnames become an initial by default, full on request, hidden with false', () => {
  assert.equal(creditText('Anna Nováková'), 'Anna N.');
  assert.equal(creditText('Zuzka Kov.'), 'Zuzka K.');
  assert.equal(creditText('Teta Horváthová'), 'Teta H.');
  assert.equal(creditText('Hela, Milka'), 'Hela, Milka');
  assert.equal(creditText('Babka G.'), 'Babka G.');
  for (const kept of ['Dánsky klub', 'Dni Ukrajiny v Košiciach', 'z obalu kypriaceho prášku', 'Mama', 'TV'])
    assert.equal(creditText(kept), kept);
  assert.equal(creditText('Anna Nováková', 'full'), 'Anna Nováková');
  assert.equal(creditText('Anna Nováková', false), null);
  assert.equal(creditText(undefined), null);
});

test('exifHasGps reads both byte orders, far tables and refuses junk headers', () => {
  // TIFF header + one IFD at `offset`, `count` entries, the GPS tag (0x8825) at entry `gpsAt`
  const tiff = ({ be = false, offset = 8, count = 1, gpsAt = 0, pad = 0 } = {}) => {
    const b = new Uint8Array(pad + offset + 2 + count * 12);
    const v = new DataView(b.buffer, pad);
    b.set(be ? [0x4d, 0x4d, 0, 0x2a] : [0x49, 0x49, 0x2a, 0], pad);
    v.setUint32(4, offset, !be);
    v.setUint16(offset, count, !be);
    for (let e = 0; e < count; e++) v.setUint16(offset + 2 + e * 12, e === gpsAt ? 0x8825 : 0x010f, !be);
    return b;
  };
  assert.equal(exifHasGps(tiff()), true, 'little-endian');
  assert.equal(exifHasGps(tiff({ be: true })), true, 'big-endian');
  assert.equal(exifHasGps(tiff({ be: true, gpsAt: -1 })), false, 'big-endian, no GPS tag');
  assert.equal(exifHasGps(tiff({ pad: 5, count: 3, gpsAt: 2 })), true, 'header inside the file, GPS last');
  assert.equal(exifHasGps(tiff({ offset: 70000 })), true, 'table past 64 KB');
  assert.equal(exifHasGps(tiff({ be: true, offset: 70000 })), true, 'big-endian table past 64 KB');
  assert.equal(exifHasGps(tiff({ count: 400, gpsAt: 399 })), true);
  assert.equal(exifHasGps(tiff({ count: 401, gpsAt: 400 })), false, 'more than 400 entries is not a real table');
  assert.equal(exifHasGps(tiff({ count: 0 })), false);
  const cut = tiff({ count: 2, gpsAt: 1 });
  assert.equal(exifHasGps(cut.slice(0, cut.length - 1)), false, 'a table that runs past the end is ignored');
});

test('npm run photo makes it safe: a recipe folder, HEIC and PNG, size cap, sideways photo turned upright', async () => {
  const { default: sharp } = await import('sharp');
  const dir = mkdtempSync(join(tmpdir(), 'cookbook-photos-'));
  try {
    const photos = join(dir, 'cookbooks/demo/polievka/photos');
    execFileSync('mkdir', ['-p', photos]);
    const gpsExif = { IFD0: { Make: 'Phone' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '48/1 34/1 0/1' } };
    // 3000 x 1000 landscape pixels, tagged "rotate 90°" (orientation 6), with a GPS block
    await sharp({ create: { width: 3000, height: 1000, channels: 3, background: '#2a6' } }).jpeg().withExif(gpsExif).withMetadata({ orientation: 6 }).toFile(join(photos, '01-big.jpg'));
    await sharp({ create: { width: 50, height: 40, channels: 3, background: '#a26' } }).png().withExif(gpsExif).toFile(join(photos, '02-plate.png'));
    const heicMade = spawnSync('sips', ['-s', 'format', 'heic', join(photos, '02-plate.png'), '--out', join(photos, '03-phone.HEIC')]).status === 0;
    const out = execFileSync('node', [join(process.cwd(), 'tools/photo.mjs'), join(dir, 'cookbooks/demo/polievka')], { encoding: 'utf8' });
    const files = readdirSync(photos).sort();
    assert.deepEqual(files, heicMade ? ['01-big.jpg', '02-plate.jpg', '03-phone.jpg'] : ['01-big.jpg', '02-plate.jpg']);
    for (const f of files) {
      const bytes = readFileSync(join(photos, f));
      assert.equal(exifHasGps(bytes), false, `${f} still has GPS`);
      const m = await sharp(bytes).metadata();
      assert.equal(m.format, 'jpeg', f);
      assert.equal(m.exif, undefined, `${f} keeps EXIF`);
      assert.ok(Math.max(m.width, m.height) <= 2400, `${f} is ${m.width}x${m.height}`);
    }
    const big = await sharp(join(photos, '01-big.jpg')).metadata();
    assert.deepEqual([big.width, big.height], [800, 2400], 'turned upright, then capped at 2400');
    assert.match(out, /01-big\.jpg {2}upright, metadata removed/);
    // with no argument it explains itself and exits 2
    assert.equal(spawnSync('node', [join(process.cwd(), 'tools/photo.mjs')]).status, 2);
    assert.equal(spawnSync('node', [join(process.cwd(), 'tools/photo.mjs'), join(dir, 'nope.jpg')]).status, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
