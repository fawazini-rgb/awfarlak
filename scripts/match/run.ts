/**
 * Merges the same product sold by different stores into one, so the app can compare them.
 * DRY_RUN=1 prints the plan. Otherwise sends it to the merge_products RPC (needs INGEST_TOKEN).
 */
import { plan, type P } from './lib.ts';

const URL_ = process.env.SUPABASE_URL!, KEY = process.env.SUPABASE_ANON_KEY!;
const H = { apikey: KEY, authorization: `Bearer ${KEY}` };

// Pages by id (id > last), not by offset: deep offsets over 120k+ products hit the 20 s statement timeout
// (Collect prices failed 2026-12-23). Each page is retried twice before giving up.
async function all<T extends { id: number }>(path: string): Promise<T[]> {
  const out: T[] = [];
  for (let last = 0; ; ) {
    let page: T[] | null = null;
    for (const wait of [0, 5000, 20000]) {
      if (wait) await new Promise((r) => setTimeout(r, wait));
      const r = await fetch(`${URL_}/rest/v1/${path}&id=gt.${last}&limit=1000`, { headers: H });
      if (r.ok) { page = (await r.json()) as T[]; break; }
      console.log(`${path} after id ${last}: ${r.status} ${(await r.text()).slice(0, 200)}`);
    }
    if (!page) throw new Error(`${path}: failed after id ${last}`);
    out.push(...page);
    if (page.length < 1000) return out;
    last = page[page.length - 1].id;
  }
}

const products = await all<{ id: number; name_ar: string; name_en: string | null; unit: string }>('products?select=id,name_ar,name_en,unit&order=id');
const listings = await all<{ id: number; product_id: number; store_id: string; qty: number; pack_count: number }>('listings?select=id,product_id,store_id,qty,pack_count&order=id');
const byProduct = new Map<number, typeof listings>();
for (const l of listings) byProduct.set(l.product_id, [...(byProduct.get(l.product_id) ?? []), l]);

const ps: P[] = products.flatMap((p) => {
  const ls = byProduct.get(p.id);
  if (!ls?.length) return [];
  const sizes = new Set(ls.map((l) => `${p.unit}:${(Number(l.qty) * l.pack_count).toFixed(3)}`));
  if (sizes.size !== 1) return [];
  return [{ id: p.id, name: `${p.name_ar} ${p.name_en ?? ''}`, stores: new Set(ls.map((l) => l.store_id)), size: [...sizes][0] }];
});

const merges = plan(ps);
const name = new Map(ps.map((p) => [p.id, p.name]));
const store = new Map(ps.map((p) => [p.id, [...p.stores].join(',')]));
console.log(`products ${products.length}, comparable ${ps.length}, merges ${merges.length}`);
if (process.env.DRY_RUN) {
  for (const [keep, drop] of merges.slice(0, Number(process.env.SHOW ?? 60)))
    console.log(`${store.get(keep)} «${name.get(keep)?.slice(0, 50)}»  ⇐  ${store.get(drop)} «${name.get(drop)?.slice(0, 50)}»`);
} else {
  for (let i = 0; i < merges.length; i += 300) {
    const r = await fetch(`${URL_}/rest/v1/rpc/merge_products`, {
      method: 'POST',
      headers: { ...H, 'content-type': 'application/json' },
      body: JSON.stringify({ p_token: process.env.INGEST_TOKEN, p_pairs: merges.slice(i, i + 300) }),
    });
    console.log('merge', r.status, await r.text());
    if (!r.ok) process.exitCode = 1;
  }
}
