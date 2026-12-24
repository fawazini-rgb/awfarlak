// Daily data audit (Fawaz 2026-12-22: find mistakes before he does). Read-only: prints a short report.
// Checks: stores whose prices stopped updating, the same product priced 3x apart between stores (a size read
// wrongly or a wrong join), sizes no shop sells (over 30 kg/L), in-stock items without a department or photo.
const url = process.env.SUPABASE_URL!, key = process.env.SUPABASE_ANON_KEY!;
const H = { apikey: key, authorization: `Bearer ${key}` };

// Paged by key (id or listing_id), not by row offset: offsets past ~100k rows timed out (2026-12-24).
async function all<T>(path: string, keyCol = 'id'): Promise<T[]> {
  const out: T[] = [];
  for (let last = 0; ; ) {
    let page: T[] | null = null;
    for (const wait of [0, 5000, 20000, 60000]) {
      if (wait) await new Promise((r) => setTimeout(r, wait));
      const res = await fetch(`${url}/rest/v1/${path}&${keyCol}=gt.${last}&limit=1000`, { headers: H }).catch(() => null);
      if (res?.ok) { page = await res.json(); break; }
    }
    if (!page) throw new Error(`${path} page after ${keyCol} ${last} failed`);
    out.push(...page);
    if (page.length < 1000) return out;
    last = (page[page.length - 1] as Record<string, number>)[keyCol];
  }
}

type P = { id: number; name_ar: string; unit: string; gpt_id: number | null; image_url: string | null };
type L = { id: number; store_id: string; product_id: number; qty: number; pack_count: number };
type O = { listing_id: number; price: number; in_stock: boolean; observed_at: string; shareholder_only: boolean };
const [products, listings, prices] = await Promise.all([
  all<P>('products?select=id,name_ar,unit,gpt_id,image_url&order=id.asc'),
  all<L>('listings?select=id,store_id,product_id,qty,pack_count&order=id.asc'),
  all<O>('latest_prices?select=listing_id,price,in_stock,observed_at,shareholder_only&shareholder_only=eq.false&order=listing_id.asc', 'listing_id'),
]);
const P = new Map(products.map((p) => [p.id, p]));
const O = new Map(prices.map((o) => [o.listing_id, o]));
const now = Date.now();

const store: Record<string, { inStock: number; newest: number; noCat: number; noImg: number }> = {};
const byProduct = new Map<number, { store: string; unitPrice: number; price: number }[]>();
const huge: string[] = [];
for (const l of listings) {
  const o = O.get(l.id), p = P.get(l.product_id);
  if (!o || !p) continue;
  const s = (store[l.store_id] ??= { inStock: 0, newest: 0, noCat: 0, noImg: 0 });
  s.newest = Math.max(s.newest, Date.parse(o.observed_at));
  if (!o.in_stock) continue;
  s.inStock++;
  if (p.gpt_id == null) s.noCat++;
  if (!p.image_url) s.noImg++;
  const total = Number(l.qty) * l.pack_count;
  if (p.unit !== 'pc' && Number(l.qty) > 30 && huge.length < 15) huge.push(`${l.store_id}: ${p.name_ar.slice(0, 50)} (${l.qty} ${p.unit})`);
  if (total > 0) {
    const list = byProduct.get(p.id) ?? byProduct.set(p.id, []).get(p.id)!;
    list.push({ store: l.store_id, unitPrice: Number(o.price) / total, price: Number(o.price) });
  }
}

console.log('audit: store | in stock | last update (hours ago) | no department | no photo');
for (const [id, s] of Object.entries(store).sort((a, b) => b[1].inStock - a[1].inStock)) {
  const h = Math.round((now - s.newest) / 36e5);
  console.log(`audit: ${id} | ${s.inStock} | ${h}${h > 48 ? ' ⚠ stopped?' : ''} | ${s.noCat} | ${s.noImg}`);
}
const gaps: [number, string, string][] = [];
for (const [pid, list] of byProduct) {
  if (new Set(list.map((x) => x.store)).size < 2) continue;
  const u = list.map((x) => x.unitPrice);
  const r = Math.max(...u) / Math.min(...u);
  if (r > 3) gaps.push([r, P.get(pid)!.name_ar.slice(0, 50), list.map((x) => `${x.store} ${x.price}`).join(', ')]);
}
gaps.sort((a, b) => b[0] - a[0]);
console.log(`audit: ${gaps.length} products sold in 2+ stores with prices 3x apart (size or join to check)`);
for (const g of gaps.slice(0, 15)) console.log(`audit:   x${g[0].toFixed(1)} ${g[1]} | ${g[2]}`);
console.log(`audit: sizes over 30 kg/L: ${huge.length >= 15 ? '15+' : huge.length}`);
for (const h of huge) console.log(`audit:   ${h}`);
const multi = [...byProduct.values()].filter((l) => new Set(l.map((x) => x.store)).size >= 2).length;
console.log(`audit: totals: ${products.length} products, ${listings.length} listings, ${multi} in-stock products in 2+ stores`);
