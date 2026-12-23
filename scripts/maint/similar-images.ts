// Products with no photo borrow the photo of a very similar product we already show (Fawaz 2026-12-23, «اغلب
// منتجات رامز ليس لها صوره ... اجلب صوره مشابهه»). Mostly items read from Instagram offers, whose names are short
// ("صانسيلك شامبو"). A borrowed photo is marked "#similar" and the site labels it «صورة تقريبية» (fixed rule 5).
// Usage: node --experimental-strip-types scripts/maint/similar-images.ts [--dry]
const URL_ = process.env.SUPABASE_URL!, KEY = process.env.SUPABASE_ANON_KEY!, TOKEN = process.env.INGEST_TOKEN ?? '';
const H = { apikey: KEY, authorization: `Bearer ${KEY}` };
const dry = process.argv.includes('--dry');

async function get<T>(path: string): Promise<T> {
  for (let i = 0; ; i++) {
    const r = await fetch(`${URL_}/rest/v1/${path}`, { headers: H });
    if (r.ok) return r.json() as Promise<T>;
    if (i >= 2) throw new Error(`${r.status} ${path.slice(0, 80)}`);
    await new Promise((ok) => setTimeout(ok, 3000));
  }
}

// Words that say nothing about which product it is.
const STOP = new Set(['عرض', 'عروض', 'حبه', 'حبة', 'حبات', 'جديد', 'من', 'مع', 'سعر', 'كرتون', 'باكيت', 'علبه', 'علبة', 'كيس', 'حجم', 'كبير', 'صغير', 'وسط', 'انتاج', 'إنتاج', 'فقط', 'الحبه', 'الحبة', 'اي', 'كل', 'او', 'و']);
const words = (s: string) => s.toLowerCase().replace(/[^\p{L}\s]/gu, ' ').split(/\s+/).filter((w) => w.length >= 2 && !STOP.has(w) && !/^(مل|جم|غم|كجم|كغ|لتر|ل|g|kg|ml|l)$/.test(w));
const jaccard = (a: string[], b: string[]) => { const A = new Set(a), B = new Set(b); let i = 0; for (const x of A) if (B.has(x)) i++; return i / (A.size + B.size - i || 1); };

type P = { id: number; name_ar: string; search_norm: string };
// Products with no photo that a store sells, from Instagram offers first (they are the ones missing photos).
const listings = await get<{ products: P | null }[]>(`listings?select=products!inner(id,name_ar,search_norm)&url=like.*instagram.com*&products.image_url=is.null&limit=3000`);
const targets = [...new Map(listings.filter((l) => l.products).map((l) => [l.products!.id, l.products!])).values()];
console.log(`similar-images: ${targets.length} products without a photo`);

const pairs: [number, number][] = [];
for (const t of targets) {
  const w = words(t.search_norm || t.name_ar);
  if (w.length < 2) continue;
  const [a, b] = w;
  const cands = await get<P[]>(`products?select=id,name_ar,search_norm&image_url=not.is.null&search_norm=ilike.*${encodeURIComponent(a)}*&search_norm=ilike.*${encodeURIComponent(b)}*&limit=40`);
  let best: P | null = null, score = 0;
  for (const c of cands) {
    const cw = words(c.search_norm || c.name_ar);
    // Every word of the short offer name must be in the other name (brand and kind), then the closest name wins.
    if (!w.every((x) => cw.includes(x))) continue;
    const s = jaccard(w, cw);
    if (s > score) { score = s; best = c; }
  }
  if (best && score >= 0.25) {
    pairs.push([t.id, best.id]);
    if (pairs.length <= 15) console.log(`  ${t.name_ar}  ←  ${best.name_ar}  (${score.toFixed(2)})`);
  }
}
console.log(`similar-images: ${pairs.length} photos found`);
if (dry || !pairs.length) process.exit(0);
let n = 0;
for (let i = 0; i < pairs.length; i += 300) {
  const res = await fetch(`${URL_}/rest/v1/rpc/copy_similar_images`, {
    method: 'POST', headers: { ...H, 'content-type': 'application/json' },
    body: JSON.stringify({ p_token: TOKEN, p_rows: pairs.slice(i, i + 300) }),
  });
  if (!res.ok) { console.log(`copy_similar_images: ${res.status} ${(await res.text()).slice(0, 200)}`); process.exit(0); }
  n += Number(await res.json());
}
console.log(`similar-images: ${n} products got a similar photo`);
