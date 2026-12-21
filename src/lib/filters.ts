// Search filters built from the results themselves (Fawaz 2026-12-21: "Tide" needs brand, size and type filters).
// Same as normalize() in search.ts (kept here so this file has no runtime imports, like the other lib files tests load).
const normalize = (s: string) => s.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u0652\u0640]/g, '').replace(/\s+/g, ' ').trim();

/** Words that start a product name but are not a brand. */
const GENERIC = new Set(['مسحوق', 'سائل', 'جل', 'منظف', 'معطر', 'شامبو', 'بلسم', 'كريم', 'صابون', 'غسول', 'مزيل', 'معجون', 'فرشاه', 'فرش', 'مناديل', 'حفاضات', 'حليب', 'عصير', 'ماء', 'مياه', 'زيت', 'لوشن', 'بخاخ', 'عطر', 'كبسولات', 'اقراص', 'حبوب', 'علبه', 'كيس', 'طقم', 'مجموعه', 'جهاز', 'شاحن', 'كيبل', 'سماعه', 'سماعات', 'غطاء', 'كفر', 'حقيبه', 'لعبه', 'ملابس', 'قميص', 'بنطلون', 'حذاء', 'pop']);

/** Brand: "… من تايد" at the end, else the first word unless it is a generic word. */
export function brandOf(name: string): string | null {
  const n = normalize(name).replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  const m = / من ([\p{L}\d]+(?: [\p{L}\d]+)?)$/u.exec(n);
  if (m) {
    const w = m[1].split(' ');
    // "من تايد" and "من دوف مين" are brands; "من 3 قطع" is not.
    if (!/^\d/.test(w[0])) return w.length > 1 && /\d/.test(w[1]) ? w[0] : m[1];
  }
  const first = n.split(' ')[0];
  if (!first || first.length < 2 || /^\d/.test(first) || GENERIC.has(first)) return null;
  return first;
}

const UNIT_AR: Record<string, string> = { kg: 'كجم', L: 'لتر', pc: 'حبة' };

/** Size from the product's match key ("1.8Lx2" → "1.8 لتر × 2"); none when only "1 piece" is known. */
export function sizeOf(matchKey: string | null | undefined): { key: string; label: string; order: number } | null {
  const m = /\|([\d.]+)(kg|L|pc)x(\d+)$/.exec(matchKey ?? '');
  if (!m) return null;
  const qty = Number(m[1]), unit = m[2], pack = Number(m[3]);
  if (unit === 'pc' && qty === 1 && pack === 1) return null;
  const q = qty < 1 && unit !== 'pc' ? `${Math.round(qty * 1000)} ${unit === 'kg' ? 'جم' : 'مل'}` : `${+qty.toFixed(3)} ${UNIT_AR[unit]}`;
  return { key: `${qty}${unit}x${pack}`, label: pack > 1 ? `${q} × ${pack}` : q, order: qty * pack + (unit === 'pc' ? 1e6 : 0) };
}

/** Product form or type, from words in the name. */
const FORMS: [string, RegExp][] = [
  ['مسحوق / بودرة', /مسحوق|بودره|باودر/],
  ['سائل / جل', /سائل|جل\b|جل |liquid|gel/],
  ['كبسولات', /كبسول|بودز|pods/],
  ['أقراص', /اقراص|قرص|tablets/],
  ['بخاخ', /بخاخ|سبراي|spray/],
  ['كريم / لوشن', /كريم|لوشن|cream|lotion/],
  ['مناديل', /مناديل|wipes/],
  ['شامبو', /شامبو|shampoo/],
  ['صابون', /صابون|soap/],
];
export function formOf(name: string): string | null {
  const n = normalize(name);
  return FORMS.find(([, re]) => re.test(n))?.[0] ?? null;
}

/** Does every query word start a word of the name (so "تايد" does not find "بيبتايد")? Prefixes ال/و/ب/ل are allowed. */
export function wordStartMatch(name: string, words: string[]): boolean {
  const tokens = normalize(name).replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/);
  return words.every((w) => tokens.some((t) => t.startsWith(w) || /^(ال|و|ب|ل|وال|بال|لل)/.test(t) && t.replace(/^(وال|بال|ال|لل|و|ب|ل)/, '').startsWith(w)));
}

export type Facet = { key: string; label: string; count: number };

/** Values found at least `min` times, most common first (sizes: smallest first). */
export function facet<T>(rows: T[], get: (r: T) => { key: string; label: string; order?: number } | null, min = 1, max = 14): Facet[] {
  const m = new Map<string, Facet & { order: number }>();
  for (const r of rows) {
    const v = get(r);
    if (!v) continue;
    const f = m.get(v.key) ?? { key: v.key, label: v.label, count: 0, order: v.order ?? 0 };
    f.count++;
    m.set(v.key, f);
  }
  const list = [...m.values()].filter((f) => f.count >= min);
  const sized = list.some((f) => f.order);
  return list.sort((a, b) => (sized ? a.order - b.order : b.count - a.count)).slice(0, max);
}
