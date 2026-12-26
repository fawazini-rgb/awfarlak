import type { Product } from './types';

/** Starter Kuwaiti dialect dictionary. The live list comes from dialect_terms. */
export const DIALECT: Record<string, string> = {
  دياي: 'دجاج',
  دجاجه: 'دجاج',
  كلينكس: 'مناديل',
  جاي: 'شاي',
  عيش: 'ارز',
  ماي: 'ماء',
  مي: 'ماء',
  سماعه: 'سماعات',
  قلايه: 'قلاية',
  كلاس: 'كوب',
  pepsi: 'بيبسي',
};

/** Ignore hamza forms, taa marbuta, alif maqsura and harakat. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshtein(a: string, b: string): number {
  const m = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = m[0];
    m[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = m[j];
      m[j] = Math.min(m[j] + 1, m[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = t;
    }
  }
  return m[b.length];
}

export function expandQuery(q: string, dict: Record<string, string> = DIALECT): string[] {
  const n = normalize(q);
  if (!n) return [];
  const map = new Map(Object.entries(dict).map(([k, v]) => [normalize(k), normalize(v)]));
  return n.split(' ').map((w) => map.get(w) ?? w);
}

/** Words for the same thing: shops write أرز, people write رز. Stems, normalised; a word of 4+ letters also covers its endings. */
const SAME: string[][] = [
  ['ارز', 'رز'], ['حفاض', 'حفاظ', 'حفايظ'], ['معكرون', 'مكرون'], ['روبيان', 'ربيان', 'جمبري'], ['رقي', 'بطيخ', 'جح'],
  ['مناديل', 'محارم'], ['دجاج', 'دياي'], ['نوتيلا', 'نوتلا'], ['ايفون', 'iphone'], ['جالكسي', 'galaxy'], ['سامسونج', 'samsung'],
];

/** Every spelling to look for, one list per word of the query. */
export function searchWords(q: string, dict?: Record<string, string>): string[][] {
  return expandQuery(q, dict).map((w) => SAME.find((g) => g.some((s) => w === s || (s.length > 3 && w.startsWith(s)))) ?? [w]);
}

const LEAD = '(?:وال|بال|ال|لل|و|ب|ل)?';
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Pattern for the database: a word of the name starts with one of these. */
export const startsWordRe = (alts: string[]) => `(^| )${LEAD.replace('?:', '')}(${alts.map(escapeRe).join('|')})`;

/**
 * How well a name fits, smaller is better: whole words before beginnings of longer ones ("روب" is yoghurt before a
 * "روبوت", "ارز" is rice before "ارزكو"), names that open with the word before those that mention it late, and the
 * thing itself before what is made for it (eggs before egg cookers, `device`; a fryer before "برجر للقلاية").
 */
export function searchRank(name: string, words: string[][], device = false): number {
  const tokens = normalize(name).replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
  let rank = 0;
  for (const alts of words) {
    const whole = tokens.findIndex((t) => alts.some((a) => new RegExp(`^${LEAD}${escapeRe(a)}${a.length > 3 ? '.{0,2}' : ''}$`).test(t)));
    rank += whole < 0 ? 4 : whole > 3 ? 1 : 0;
    if (whole >= 0 && !alts.some((a) => tokens[whole].startsWith(a))) rank += 0.3;
    if (device && whole > 0) rank += 0.5;
  }
  return rank;
}

export function matches(p: Product, q: string, dict?: Record<string, string>): boolean {
  const words = expandQuery(q, dict);
  if (!words.length) return true;
  const hay = normalize([p.nameAr, p.nameEn, p.gtin, p.modelNo, p.category].filter(Boolean).join(' '));
  const tokens = hay.split(' ');
  return words.every(
    (w) => hay.includes(w) || (w.length > 3 && tokens.some((t) => t.length > 3 && levenshtein(t, w) <= 1)),
  );
}
