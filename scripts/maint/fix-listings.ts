// Listing cleanup after 0037, and again after any change to the size reader (parseSize):
// 1. drops stale copies of a store item left under an older size (drop_stale_copies), and old prices
//    claimed with 60%+ off that were never seen charged (clear_unproven_discounts),
// 2. re-reads the size of each item a single store sells from its name, with today's parseSize, and saves
//    the ones that changed (set_listing_sizes). Items read from Instagram posts or flyers (sizes from the
//    post reader) and KDD (sizes from its product pages) are left out. DRY_RUN=1 only prints.
//    Only one change is saved: a count that sits inside the box ("30 قطعة - 375 جم" saved as 30 boxes) becomes 1.
//    Stores often give a size their product name leaves out, and a device's litres or kilos are its capacity, so
//    re-reading everything from the name would spoil more sizes than it fixes (dry run 2026-12-25: 687 devices).
import { boxedCount } from './boxed-count.ts';

const url = process.env.SUPABASE_URL!, key = process.env.SUPABASE_ANON_KEY!, token = process.env.INGEST_TOKEN!;
const dry = process.env.DRY_RUN === '1';
const H = { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' };

async function rpc(name: string, body: object): Promise<string> {
  for (const wait of [0, 5000, 20000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    const res = await fetch(`${url}/rest/v1/rpc/${name}`, { method: 'POST', headers: H, body: JSON.stringify({ p_token: token, ...body }) });
    const t = await res.text();
    if (res.ok) return t;
    console.log(name, res.status, t.slice(0, 200));
  }
  throw new Error(`${name} failed`);
}

if (!dry) {
  let gone = 0;
  for (;;) { const n = Number(await rpc('drop_stale_copies', { p_limit: 2000 })); gone += n; if (n < 2000) break; }
  console.log(`fix-listings: ${gone} stale copies removed`);
  console.log(`fix-listings: ${await rpc('clear_unproven_discounts', {})} unproven 60%+ discounts cleared`);
}

type L = { id: number; store_id: string; external_id: string | null; product_id: number; qty: number; pack_count: number; products: { name_ar: string; unit: string } | null };
const all: L[] = [];
// Paged by id (keyset), not by row offset: an offset past 100k rows timed out on a busy database (2026-12-24).
for (let last = 0; ; ) {
  let page: L[] | null = null;
  for (const wait of [0, 5000, 20000, 60000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    const res = await fetch(`${url}/rest/v1/listings?select=id,store_id,external_id,product_id,qty,pack_count,products(name_ar,unit)&id=gt.${last}&order=id.asc&limit=1000`, { headers: H }).catch(() => null);
    if (res?.ok) { page = await res.json(); break; }
  }
  if (!page) throw new Error(`listings page after id ${last} failed`);
  if (page.length) last = page[page.length - 1].id;
  all.push(...page);
  if (page.length < 1000) break;
}
// Today's price per listing (in-stock ones): it settles whether a weight is the box's or each piece's.
const price = new Map<number, number>();
for (let last = 0; ; ) {
  const res = await fetch(`${url}/rest/v1/store_cards_fast?select=id,price&id=gt.${last}&order=id.asc&limit=1000`, { headers: H }).catch(() => null);
  if (!res?.ok) { console.log(`fix-listings: prices read up to listing ${last} only`); break; }
  const page: { id: number; price: number }[] = await res.json();
  for (const r of page) price.set(r.id, Number(r.price));
  if (page.length < 1000) break;
  last = page[page.length - 1].id;
}
const per = new Map<number, number>();
for (const l of all) per.set(l.product_id, (per.get(l.product_id) ?? 0) + 1);
const rows: { id: number; qty: number; pack: number; unit: string }[] = [];
const byStore: Record<string, number> = {};
for (const l of all) {
  if (l.store_id === 'kdd' || /^(ig|up):/.test(l.external_id ?? '') || !l.products || per.get(l.product_id)! > 1) continue;
  const s = boxedCount(l.products.name_ar, { qty: Number(l.qty), pack: l.pack_count, unit: l.products.unit }, price.get(l.id));
  if (!s) continue;
  rows.push({ id: l.id, qty: s.qty, pack: s.pack, unit: s.unit });
  byStore[l.store_id] = (byStore[l.store_id] ?? 0) + 1;
  if (dry) console.log(l.store_id, l.products.name_ar.slice(0, 60), [Number(l.qty), l.pack_count, l.products.unit], price.get(l.id), '→', [s.qty, s.pack, s.unit]);
}
console.log(`fix-listings: ${all.length} listings read, ${rows.length} sizes to correct`, byStore);
if (!dry) {
  let saved = 0;
  for (let i = 0; i < rows.length; i += 500) saved += Number(await rpc('set_listing_sizes', { p_rows: rows.slice(i, i + 500) }));
  console.log(`fix-listings: ${saved} sizes corrected`);
}
