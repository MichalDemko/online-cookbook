import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAmount, parseNumber, scaleLine, formatNumber, findAmounts } from '../src/lib/scale.js';

test('parses the amounts the notebooks use', () => {
  assert.equal(parseNumber('1/2'), 0.5);
  assert.equal(parseNumber('1,5'), 1.5);
  assert.equal(parseNumber('1.5'), 1.5);
  assert.equal(parseNumber('1 1/2'), 1.5);
  assert.equal(parseNumber('½'), 0.5);
  assert.equal(parseNumber('2½'), 2.5);
  assert.deepEqual(parseAmount('3/4-1 sendvičový chlieb'), { prefix: '', from: 0.75, to: 1, rest: ' sendvičový chlieb' });
  assert.equal(parseAmount('soľ podľa potreby'), null);
  assert.equal(parseAmount('Cesto:'), null);
});

test('worked examples, by hand', () => {
  assert.equal(scaleLine('500 g hladkej múky', 2), '1000 g hladkej múky');
  assert.equal(scaleLine('1/2 l mlieka', 3), '1 1/2 l mlieka');
  assert.equal(scaleLine('1,5 kg údenej šunky', 0.5), '3/4 kg údenej šunky');
  assert.equal(scaleLine('3 žĺtky', 0.5), '1 1/2 žĺtky');
  assert.equal(scaleLine('3/4-1 sendvičový chlieb', 2), '1 1/2-2 sendvičový chlieb');
  assert.equal(scaleLine('1-2 jogurty (aspoň 10 %)', 3), '3-6 jogurty (aspoň 10 %)');
  assert.equal(scaleLine('140 g cukru', 0.5), '70 g cukru');
  assert.equal(scaleLine('1 1/2 tbsp sugar', 2, 'en'), '3 tbsp sugar');
  assert.equal(scaleLine('2,4 kg', 1), '2,4 kg');
  assert.equal(scaleLine('7 vajec', 0.5), '3 1/2 vajec');
  assert.equal(scaleLine('25 dkg masla', 3), '75 dkg masla');
  assert.equal(formatNumber(2.4, 'sk'), '2,4');
  assert.equal(formatNumber(2.4, 'en'), '2.4');
  assert.equal(formatNumber(12.25, 'sk'), '12,3');
});

test('every amount in a line scales, not only the first (real notebook lines)', () => {
  assert.equal(scaleLine('100 g čokolády alebo 40 g kakaa', 2), '200 g čokolády alebo 80 g kakaa');
  assert.equal(scaleLine('1 ks vajce alebo 2 žĺtky', 2), '2 ks vajce alebo 4 žĺtky');
  assert.equal(scaleLine('2 bal. Vitapomaranč alebo šťava z 2-3 pomarančov', 2), '4 bal. Vitapomaranč alebo šťava z 4-6 pomarančov');
  assert.equal(scaleLine('cca 150 g mletých orechov', 2), 'cca 300 g mletých orechov');
  assert.equal(scaleLine('sneh zo 6 bielkov', 0.5), 'sneh zo 3 bielkov');
  assert.equal(scaleLine('5 dkg (50 g) butter', 2, 'en'), '10 dkg (100 g) butter');
  assert.equal(scaleLine('30 vajec (10 celých, 20 na žĺtky)', 2), '60 vajec (20 celých, 40 na žĺtky)');
  assert.equal(scaleLine('1x suchárov', 2), '2x suchárov');
});

test('numbers that are not amounts stay: temperatures, percent, sizes, times, ratios, size of each item', () => {
  assert.equal(scaleLine('40% rum', 2), '40% rum');
  assert.equal(scaleLine('pečieme pri 180 °C', 2), 'pečieme pri 180 °C');
  assert.equal(scaleLine('3 jarné cibuľky, nakrájané na 3 cm kúsky', 2), '6 jarné cibuľky, nakrájané na 3 cm kúsky');
  assert.equal(scaleLine('150 g rezancov (5 mm)', 2), '300 g rezancov (5 mm)');
  assert.equal(scaleLine('2 PL medu, zohriať 10 min', 3), '6 PL medu, zohriať 10 min');
  assert.equal(scaleLine('voda a mlieko v pomere 1:1', 2), 'voda a mlieko v pomere 1:1');
  assert.equal(scaleLine('3 ks tvarohu (3× 250 g)', 2), '6 ks tvarohu (6× 250 g)');
  assert.equal(scaleLine('3 tvarohy (x 250 g)', 2), '6 tvarohy (x 250 g)');
  assert.equal(scaleLine('2x 3 dl mlieka', 2), '4x 3 dl mlieka');
  assert.equal(scaleLine('2x piškóta zo 7 vajec', 2), '4x piškóta zo 7 vajec');
  assert.equal(scaleLine('2×2 oblátky', 2), '4×2 oblátky');
  assert.equal(scaleLine('1 kokos (0,20-0,25)', 2), '2 kokos (0,4-0,5)');
  // a share of the batch stays; half a lemon or gelatine for half a litre is an amount and scales
  assert.equal(scaleLine('kakao do 1/2 cesta', 2), 'kakao do 1/2 cesta');
  assert.equal(scaleLine('cocoa for 1/2 of the batter', 2, 'en'), 'cocoa for 1/2 of the batter');
  assert.equal(scaleLine('lístkové cesto (1/2 na spodok, 1/2 na vrch)', 2), 'lístkové cesto (1/2 na spodok, 1/2 na vrch)');
  assert.equal(scaleLine('šťava z 1/2 citróna', 2), 'šťava z 1 citróna');
  assert.equal(scaleLine('želatína na 1/2 litra', 2), 'želatína na 1 litra');
});
test('unscalable lines stay exactly as written', () => {
  for (const line of ['soľ podľa potreby', 'vanilka', 'Na ochutenie (napr.):', 'orechy a citrónová kôra', '']) {
    for (const f of [0.5, 2, 3]) assert.equal(scaleLine(line, f), line);
  }
});

// Properties over a generated sample of lines and factors.
const UNITS = ['g', 'kg', 'dkg', 'l', 'dl', 'ml', 'PL', 'ČL', 'ks', 'vajcia', 'bal.'];
const AMOUNTS = ['1', '2', '3', '5', '10', '12', '25', '100', '125', '250', '500', '1000', '1/2', '1/4', '3/4', '1/3', '2/3', '1,5', '0,5', '2,25', '1 1/2', '½', '¾'];
const TAILS = ['kakao do 1/2 cesta', 'niečoho', 'cukru alebo 40 g medu', 'múky (cca 2 PL na posypanie)', 'smotany 33 %', 'cesta na 2 cm plát', 'mlieka, 180 °C', 'zo 6 vajec'];
const FACTORS = [0.5, 1, 2, 3];
const lines = AMOUNTS.flatMap((a, i) => UNITS.map((u, j) => `${a} ${u} ${TAILS[(i + j) % TAILS.length]}`));
const mask = (l) => findAmounts(l).reduceRight((s, a) => s.slice(0, a.index) + '#' + s.slice(a.index + a.text.length), l);
const near = (got, want) => Math.abs(got - want) <= (want >= 100 ? 0.5 : want >= 10 ? 0.05 : 0.01) + 1e-9;

test('property: scaling by 1 is the identity (all generated lines)', () => {
  for (const l of lines) assert.equal(scaleLine(l, 1), l);
});

test('property: every amount becomes amount × factor, every other number and all text stay', () => {
  let n = 0;
  for (const l of lines) {
    const before = findAmounts(l);
    assert.ok(before[0]?.amount, `leading amount not found: ${l}`);
    for (const f of FACTORS) {
      const out = scaleLine(l, f);
      const after = findAmounts(out);
      assert.equal(after.length, before.length, `number count changed: ${l} ×${f} → ${out}`);
      before.forEach((b, i) => {
        const a = after[i];
        if (b.amount) {
          assert.ok(near(a.from, b.from * f), `${l} ×${f} → ${out}: ${a.text} is not ${b.from * f}`);
          if (b.to !== undefined) assert.ok(near(a.to, b.to * f), `${l} ×${f} → ${out}: range end`);
        } else {
          assert.equal(a.text, b.text, `kept number changed: ${l} ×${f} → ${out}`);
        }
      });
      assert.equal(mask(out), mask(l), `text changed: ${l} ×${f} → ${out}`);
      n++;
    }
  }
  assert.equal(n, lines.length * FACTORS.length);
});

test('edge cases: unicode fractions, zero denominators, nice fractions, rounding bands, defaults', () => {
  assert.equal(parseNumber('¼'), 0.25);
  assert.equal(parseNumber('¾'), 0.75);
  assert.ok(Math.abs(parseNumber('⅓') - 1 / 3) < 1e-9);
  assert.ok(Math.abs(parseNumber('⅔') - 2 / 3) < 1e-9);
  assert.equal(parseNumber('⅛'), 0.125);
  assert.equal(parseAmount('1/0 l vody'), null);
  assert.equal(formatNumber(1 / 8), '1/8');
  assert.equal(formatNumber(1 / 3), '1/3');
  assert.equal(formatNumber(2 / 3), '2/3');
  assert.equal(formatNumber(0.25), '1/4');
  assert.equal(formatNumber(9.5), '9 1/2');
  assert.equal(formatNumber(10.5), '10,5');
  assert.equal(formatNumber(100.4), '100');
  assert.equal(formatNumber(99.94), '99,9');
  assert.equal(formatNumber(2.4), '2,4');
  assert.equal(scaleLine('2,4 kg zemiakov', 2), '4,8 kg zemiakov');
  assert.equal(scaleLine('2 vajcia na plnku:', 2), '2 vajcia na plnku:');
  assert.equal(scaleLine(null, 2), null);
  assert.equal(scaleLine('⅓ l smotany', 3), '1 l smotany');
});

test('more edges: bad range end, near-whole numbers', () => {
  assert.equal(parseAmount('1-1/0 l vody'), null);
  assert.equal(formatNumber(3.005), '3');
  assert.equal(formatNumber(3.02), '3,02');
  assert.equal(scaleLine(12, 2), 12);
});

test('round 3: a handful (hrsť) scales; a whole number before "of the" is an amount', () => {
  assert.equal(scaleLine('1 hrsť thajskej bazalky', 2, 'sk'), '2 hrsť thajskej bazalky');
  assert.equal(scaleLine('2 hrste orechov', 2, 'sk'), '4 hrste orechov');
  assert.equal(scaleLine('10 vajec (4 bielka vyšľahať)', 2, 'sk'), '20 vajec (8 bielka vyšľahať)');
  assert.equal(scaleLine('10 eggs (whisk 4 of the whites)', 2, 'en'), '20 eggs (whisk 8 of the whites)');
  assert.equal(scaleLine('cocoa for 1/2 of the batter', 2, 'en'), 'cocoa for 1/2 of the batter');
  assert.equal(scaleLine('bake 1 h', 2, 'en'), 'bake 1 h');
  assert.equal(scaleLine('2 hrs rest', 2, 'en'), '2 hrs rest');
});
