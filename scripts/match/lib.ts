/** Finds the same product listed by different stores, so their prices can be compared. */

export type P = { id: number; name: string; stores: Set<string>; size: string };

const STOP = new Set(['من', 'مع', 'في', 'عدد', 'حبه', 'حبات', 'قطعه', 'قطع', 'مل', 'لتر', 'لترات', 'غم', 'جم', 'جرام', 'غرام', 'كجم', 'كغ', 'كيلو', 'ml', 'kg', 'g', 'gm', 'l', 'ltr', 'pcs', 'pc', 'x', 'او', 'or', 'and', 'the', 'of', 'with', 'عبوه', 'كرتون', 'حجم', 'وزن', 'الوزن', 'الصافي', 'متنوع', 'متنوعه', 'assorted', 'pack', 'د', 'ك', 'دك', 'kd', 'فقط', 'مجانا', 'free', 'عرض']);
const ARABIC_DIGITS = /[٠-٩]/g;

export function tokens(name: string): string[] {
  const s = name
    .replace(ARABIC_DIGITS, (d) => String(d.charCodeAt(0) - 0x660))
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[\u064B-\u0652\u0640\u200b-\u200f\u202a-\u202e]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ');
  const out: string[] = [];
  for (let w of s.split(/\s+/)) {
    if (!w || /\d/.test(w) || STOP.has(w)) continue;
    // Drop the Arabic article and "with/and" prefixes so "بالحليب" meets "حليب".
    if (/^[\u0600-\u06ff]/.test(w)) w = w.replace(/^(وال|بال|لل|ال|و(?=ال))/, '');
    if (w.length < 2 || STOP.has(w)) continue;
    out.push(w);
  }
  return [...new Set(out)];
}

/** Words that make two otherwise similar names different products (cut, fat, flavour, colour...). */
const DISTINCT = new Set(('صدور صدر اجنحه جناح افخاذ فخذ فيليه ناجتس برجر نقانق كباب مفروم ستيك كامل قليل خالي لايت زيرو دايت ' +
  'ابيض اسمر بني احمر اخضر اصفر اسود حار عادي بقري غنم لحم دجاج سمك تونه ليمون فراوله شوكولاته شوكولا فانيلا نعناع برتقال تفاح ' +
  'مانجو مانجا عنب اناناس كرز توت حليب مشكله مشكل جوز هند زيتون ذره دوار عباد بسمتي مزه سيلاني اخضر كلاسيك اصلي ' +
  'light zero diet white brown red green black spicy beef chicken lemon strawberry chocolate vanilla mint orange apple').split(' '));
const isArabic = (t: string) => /^[\u0600-\u06ff]/.test(t);

/** Pairs of products from different stores, same size, whose names mostly agree. Best first. */
export function candidatePairs(products: P[]): { a: P; b: P; score: number }[] {
  const toks = new Map(products.map((p) => [p.id, tokens(p.name)]));
  const df = new Map<string, number>();
  for (const t of toks.values()) for (const w of t) df.set(w, (df.get(w) ?? 0) + 1);
  // A rare Arabic word is usually a brand or a product line: both names must agree on those.
  const rare = (t: string) => isArabic(t) && (df.get(t) ?? 0) <= 8;
  const bySize = new Map<string, P[]>();
  for (const p of products) bySize.set(p.size, [...(bySize.get(p.size) ?? []), p]);
  const pairs: { a: P; b: P; score: number }[] = [];
  for (const group of bySize.values()) {
    if (group.length < 2 || group.length > 400) continue;
    for (let i = 0; i < group.length; i++)
      for (let j = i + 1; j < group.length; j++) {
        const a = group[i], b = group[j];
        if ([...a.stores].some((s) => b.stores.has(s))) continue;
        const ta = toks.get(a.id)!, tb = toks.get(b.id)!;
        if (ta.length < 2 || tb.length < 2) continue;
        const shared = ta.filter((t) => tb.includes(t));
        if (shared.length < 2) continue;
        const overlap = shared.length / Math.min(ta.length, tb.length);
        const jaccard = shared.length / new Set([...ta, ...tb]).size;
        // The brand is almost always the first word in both stores' names.
        // A common word ("حليب", "لحم") in first place is not a brand: a store that leaves the brand out must not
        // be joined to a branded product (Makani's "حليب كامل الدسم" was joined to Almarai's milk, 2026-12-20).
        const brand = [ta[0], tb[0]].some((t) => ta.includes(t) && tb.includes(t) && (!isArabic(t) || (df.get(t) ?? 0) <= 60));
        if (!brand || overlap < 0.75 || jaccard < 0.45) continue;
        const onlyA = ta.filter((t) => !tb.includes(t)), onlyB = tb.filter((t) => !ta.includes(t));
        if ([...onlyA, ...onlyB].some((t) => DISTINCT.has(t))) continue;
        if ([...onlyA, ...onlyB].filter(rare).length > 1) continue;
        if (!shared.some(rare) && !shared.some((t) => (df.get(t) ?? 0) <= 40)) continue;
        pairs.push({ a, b, score: overlap + jaccard });
      }
  }
  return pairs.sort((x, y) => y.score - x.score);
}

/** Groups products into clusters with at most one product per store. Returns [keep, merge-into-keep] pairs. */
export function plan(products: P[]): [number, number][] {
  const parent = new Map(products.map((p) => [p.id, p.id]));
  const stores = new Map(products.map((p) => [p.id, new Set(p.stores)]));
  const find = (x: number): number => (parent.get(x) === x ? x : (parent.set(x, find(parent.get(x)!)), parent.get(x)!));
  for (const { a, b } of candidatePairs(products)) {
    const ra = find(a.id), rb = find(b.id);
    if (ra === rb) continue;
    const sa = stores.get(ra)!, sb = stores.get(rb)!;
    if ([...sa].some((s) => sb.has(s))) continue;
    const [keep, drop] = ra < rb ? [ra, rb] : [rb, ra];
    parent.set(drop, keep);
    stores.set(keep, new Set([...sa, ...sb]));
  }
  return products.filter((p) => find(p.id) !== p.id).map((p) => [find(p.id), p.id]);
}
