// Servings scaler. Multiplies every amount in an ingredient line
// ("500 g múky", "1/2 l mlieka", "100 g čokolády alebo 40 g kakaa", "cca 150 g", "sneh zo 6 bielkov").
// Numbers that are not amounts stay as written: temperatures and percentages (180 °C, 10 %),
// sizes (3 cm, 5 mm), times (20 min, 1 h) and shares of the batch (do 1/2 cesta). All other text is left exactly as written.
// Pure functions: also loaded in the browser by src/scripts/recipe.js.

const UNICODE_FRACTIONS = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };
const NUM = String.raw`(?:\d+[½¼¾⅓⅔⅛]|\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?|[½¼¾⅓⅔⅛])`;
const LEAD = new RegExp(String.raw`^(\s*)(${NUM})(?:\s*[-–]\s*(${NUM}))?(?=$|[\s\p{L}x×(%°])`, 'u');
// Any amount or range in the line, not glued to a letter or another number.
// "3× 250 g", "2x 3 dl", "2x piškóta zo 7 vajec": the count before x/× scales, the size of each item does not.
const ANY = new RegExp(String.raw`(?<![\p{L}\d.,/:])(${NUM})(?:\s*[-–]\s*(${NUM}))?(?![\d/])`, 'gu');
// What may follow a number that is not an amount: percent, degrees, ratios, sizes, times.
const MULTIPLIER = /^\s*[x×](?!\p{L}{2})/u;
const AFTER_X = /[x×]\s*$/u;
// A share of the batch, not an amount: "kakao do 1/2 cesta", "1/2 na spodok, 1/2 na vrch".
const SHARE = /^\s*(?:cest[aou](?!\p{L})|batter\b|dough\b|na\s+(?:spodok|vrch)(?!\p{L})|for\s+the\s+(?:bottom|top)\b)/iu;
// "1/2 of the batter" is a share; "4 of the whites" is an amount
const SHARE_OF = /^\s*of\s+the\b/iu;
// (?!\p{L}) and not \b: \b counts ť as a break, so "hrsť" (a handful) would read as "hrs"
const NOT_AMOUNT = /^\s*(?:%|°|:\s*\d|cm(?!\p{L})|mm(?!\p{L})|min(?!\p{L})|min\.|minút|minúty|minutes?(?!\p{L})|hod|h(?!\p{L})|hours?(?!\p{L})|hrs?(?!\p{L})|sek|sec|inch)/iu;

/** "1 1/2" → 1.5, "1,5" → 1.5, "½" → 0.5, "2½" → 2.5 */
export function parseNumber(s) {
  s = s.trim();
  const uni = /^(\d*)([½¼¾⅓⅔⅛])$/.exec(s);
  if (uni) return (uni[1] ? Number(uni[1]) : 0) + UNICODE_FRACTIONS[uni[2]];
  const mixed = /^(\d+)\s+(\d+)\/(\d+)$/.exec(s);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const frac = /^(\d+)\/(\d+)$/.exec(s);
  if (frac) return Number(frac[2]) === 0 ? NaN : Number(frac[1]) / Number(frac[2]);
  return Number(s.replace(',', '.'));
}

/** Leading amount of a line, or null. { prefix, from, to?, rest } */
export function parseAmount(line) {
  const m = LEAD.exec(line);
  if (!m) return null;
  const from = parseNumber(m[2]);
  const to = m[3] !== undefined ? parseNumber(m[3]) : undefined;
  if (!Number.isFinite(from) || (to !== undefined && !Number.isFinite(to))) return null;
  return { prefix: m[1], from, to, rest: line.slice(m[0].length) };
}

const NICE = [
  [1 / 8, '1/8'], [1 / 4, '1/4'], [1 / 3, '1/3'], [1 / 2, '1/2'], [2 / 3, '2/3'], [3 / 4, '3/4'],
];

/** 1.5 → "1 1/2", 0.25 → "1/4", 2.4 → "2,4" (sk) / "2.4" (en), 1500 → "1500" */
export function formatNumber(n, lang = 'sk') {
  const whole = Math.floor(n + 1e-9);
  const frac = n - whole;
  if (frac < 0.01) return String(whole);
  if (n < 10) {
    for (const [v, label] of NICE) {
      if (Math.abs(frac - v) < 0.01) return whole ? `${whole} ${label}` : label;
    }
  }
  const rounded = n >= 100 ? Math.round(n) : n >= 10 ? Math.round(n * 10) / 10 : Math.round(n * 100) / 100;
  const s = String(rounded);
  return lang === 'sk' ? s.replace('.', ',') : s;
}

/** Every number in a line: { text, index, from, to?, amount } where amount is false for sizes of each item,
 * temperatures, percentages, ratios, lengths and times. */
export function findAmounts(line) {
  if (typeof line !== 'string') return [];
  const out = [];
  let perItem = false; // after "2x" the rest of the line describes one item
  for (const m of line.matchAll(ANY)) {
    const from = parseNumber(m[1]);
    const to = m[2] !== undefined ? parseNumber(m[2]) : undefined;
    const after = line.slice(m.index + m[0].length);
    const isMultiplier = MULTIPLIER.test(after);
    const ok = Number.isFinite(from) && (to === undefined || Number.isFinite(to));
    const amount = ok && !NOT_AMOUNT.test(after) && !SHARE.test(after) && !(SHARE_OF.test(after) && !Number.isInteger(from)) && !AFTER_X.test(line.slice(0, m.index)) && (isMultiplier || !perItem);
    if (isMultiplier) perItem = true;
    out.push({ text: m[0], index: m.index, from, to, amount });
  }
  return out;
}

function formatRange(from, to, lang) {
  const a = formatNumber(from, lang), b = formatNumber(to, lang);
  // never mix "0,4-1/2": if one end is a decimal, write both as decimals
  if (a.includes('/') !== b.includes('/') && (/[.,]/.test(a) || /[.,]/.test(b))) {
    const dec = (n) => { const r = String(Math.round(n * 100) / 100); return lang === 'sk' ? r.replace('.', ',') : r; };
    return `${dec(from)}-${dec(to)}`;
  }
  return `${a}-${b}`;
}

/** Scale one ingredient line by `factor`. Group headings ("Cesto:") and lines without amounts are returned unchanged. */
export function scaleLine(line, factor, lang = 'sk') {
  if (factor === 1) return line;
  if (typeof line !== 'string' || /:\s*$/.test(line)) return line;
  let out = '', last = 0;
  for (const a of findAmounts(line)) {
    if (!a.amount) continue;
    out += line.slice(last, a.index) + (a.to !== undefined ? formatRange(a.from * factor, a.to * factor, lang) : formatNumber(a.from * factor, lang));
    last = a.index + a.text.length;
  }
  return out + line.slice(last);
}
