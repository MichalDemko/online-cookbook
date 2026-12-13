import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countLabel, formatMinutes, t, localized } from '../src/lib/i18n.js';
import { switchLang, url } from '../src/lib/url.js';
import sk from '../src/i18n/sk.json' with { type: 'json' };
import en from '../src/i18n/en.json' with { type: 'json' };

test('Slovak plural forms: 1 recept, 2-4 recepty, 0 and 5+ receptov; English recipe/recipes', () => {
  assert.equal(countLabel(1, 'sk'), '1 recept');
  for (const n of [2, 3, 4]) assert.equal(countLabel(n, 'sk'), `${n} recepty`);
  for (const n of [0, 5, 11, 143]) assert.equal(countLabel(n, 'sk'), `${n} receptov`);
  assert.equal(countLabel(1, 'en'), '1 recipe');
  for (const n of [0, 2, 4, 5]) assert.equal(countLabel(n, 'en'), `${n} recipes`);
});

test('minutes read as minutes, hours, hours+minutes, whole days', () => {
  assert.equal(formatMinutes(45, 'sk'), '45 min');
  assert.equal(formatMinutes(60, 'sk'), '1 h');
  assert.equal(formatMinutes(90, 'en'), '1 h 30 min');
  assert.equal(formatMinutes(720, 'sk'), '12 h');
  assert.equal(formatMinutes(7200, 'sk'), '5 dní');
  assert.equal(formatMinutes(7200, 'en'), '5 days');
  assert.equal(formatMinutes(1440, 'en'), '24 h');
});

test('every UI string exists in both languages, placeholders match', () => {
  assert.deepEqual(Object.keys(sk).sort(), Object.keys(en).sort());
  for (const k of Object.keys(sk)) {
    const ph = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    assert.equal(ph(sk[k]), ph(en[k]), k);
  }
  assert.equal(t('search.count', 'sk', { n: '{n}', total: '{total}' }), '{n} z {total}');
  assert.equal(localized({ sk: 'A', en: 'B' }, 'en'), 'B');
  assert.equal(localized('plain', 'en'), 'plain');
});

test('language switch keeps the rest of the path', () => {
  assert.equal(switchLang('/sk/mama/zazvorovica/', 'en'), '/en/mama/zazvorovica/');
  assert.equal(switchLang('/en/', 'sk'), '/sk/');
  assert.equal(switchLang('/sk/search/', 'en'), '/en/search/');
  assert.equal(url('sk', 'mama', 'x'), '/sk/mama/x/');
  assert.equal(url(), '/');
});

test('the servings word agrees with the number', async () => {
  const { servingsWord } = await import('../src/lib/i18n.js');
  assert.deepEqual([1, 2, 4, 5, 8, 1.5, 0.5].map((n) => servingsWord(n, 'sk')), ['porcia', 'porcie', 'porcie', 'porcií', 'porcií', 'porcie', 'porcie']);
  assert.deepEqual([1, 2, 0.5].map((n) => servingsWord(n, 'en')), ['serving', 'servings', 'servings']);
});
