import site from '../../site.config.mjs';
import sk from '../i18n/sk.json' with { type: 'json' };
import en from '../i18n/en.json' with { type: 'json' };

const STRINGS = { sk, en };
export const LANGS = site.languages;
export const DEFAULT_LANG = LANGS[0];

/** t('home.count', 'sk', { n: 5 }) → "5 receptov" */
export function t(key, lang, vars = {}) {
  const s = STRINGS[lang]?.[key] ?? STRINGS[DEFAULT_LANG][key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}

/** Slovak has three plural forms: 1 recept, 2–4 recepty, 5+ receptov. */
export function countLabel(n, lang) {
  if (n === 1) return t('home.count.one', lang, { n });
  if (lang === 'sk' && n >= 2 && n <= 4) return t('home.count.few', lang, { n });
  return t('home.count', lang, { n });
}

/** Which word form a number takes: Slovak 1 porcia, 2–4 porcie, 5+ porcií, 1,5 porcie. */
export function pluralForm(n, lang) {
  if (n === 1) return 'one';
  if (!Number.isInteger(n)) return lang === 'sk' ? 'frac' : 'many';
  if (lang === 'sk' && n >= 2 && n <= 4) return 'few';
  return 'many';
}

export function servingsWord(n, lang) {
  return t(`recipe.servings.${pluralForm(n, lang)}`, lang);
}

export function otherLangs(lang) {
  return LANGS.filter((l) => l !== lang);
}

export function formatMinutes(min, lang) {
  if (min >= 2880 && min % 1440 === 0) return t('time.d', lang, { n: min / 1440 });
  if (min < 60) return t('time.min', lang, { n: min });
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? t('time.hmin', lang, { h, m }) : t('time.h', lang, { n: h });
}

export function localized(value, lang) {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  return value[lang] ?? value[DEFAULT_LANG] ?? Object.values(value)[0];
}
