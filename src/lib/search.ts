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

export function matches(p: Product, q: string, dict?: Record<string, string>): boolean {
  const words = expandQuery(q, dict);
  if (!words.length) return true;
  const hay = normalize([p.nameAr, p.nameEn, p.gtin, p.modelNo, p.category].filter(Boolean).join(' '));
  const tokens = hay.split(' ');
  return words.every(
    (w) => hay.includes(w) || (w.length > 3 && tokens.some((t) => t.length > 3 && levenshtein(t, w) <= 1)),
  );
}
