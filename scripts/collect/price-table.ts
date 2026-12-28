// New prices and stock for a store's items that are already on the site, from a table in the private backups repo
// (Sultan Center, read by Fawaz's agent ذيب٢, 2026-12-28). Each row: { sku, price, was, stock, at }.
// Name, size and product stay as they are on the site, so sizes corrected by hand are not guessed again.
// A price that moved more than HOLD times (default 3) up or down is printed and left out, not published.
import { readFileSync } from 'node:fs';
import type { Item } from './lib.ts';
import { sendItems } from './send.ts';

type Row = { sku: string; price: number; was: number | null; stock: boolean; at: string };
type Listing = { id: number; external_id: string; url: string; qty: number; pack_count: number;
  products: { name_ar: string; match_key: string; unit: string; category: string } | null; latest_prices: { price: number; in_stock: boolean }[] | { price: number; in_stock: boolean } | null };
const STORE = process.env.STORE!;
const HOLD = Number(process.env.HOLD ?? 3);
const url = process.env.SUPABASE_URL!, key = process.env.SUPABASE_ANON_KEY!, token = process.env.INGEST_TOKEN;
const headers = { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' };
const rows = new Map((JSON.parse(readFileSync(process.env.TABLE!, 'utf8')) as Row[]).map((r) => [`sku:${r.sku}`, r]));

const listings: Listing[] = [];
for (let last = 0; ;) {
  const res = await fetch(`${url}/rest/v1/listings?select=id,external_id,url,qty,pack_count,products(name_ar,match_key,unit,category),latest_prices(price,in_stock)&store_id=eq.${STORE}&external_id=like.sku:*&id=gt.${last}&order=id&limit=1000`, { headers });
  if (!res.ok) throw new Error(`listings ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const page = (await res.json()) as Listing[];
  listings.push(...page);
  if (page.length < 1000) break;
  last = page.at(-1)!.id;
}

const items: Item[] = [];
const count = { same: 0, up: 0, down: 0, out: 0, back: 0, missing: 0, held: 0 };
let oldest = '';
for (const l of listings) {
  const r = rows.get(l.external_id);
  if (!r || !l.products || !(r.price > 0)) { count.missing++; continue; }
  const now = [l.latest_prices ?? []].flat()[0];
  if (now && (r.price > now.price * HOLD || r.price * HOLD < now.price)) {
    count.held++;
    console.log(`held: ${l.external_id} ${now.price} -> ${r.price} ${l.products.name_ar}`);
    continue;
  }
  if (now) count[r.price > now.price ? 'up' : r.price < now.price ? 'down' : 'same']++;
  if (now?.in_stock && !r.stock) count.out++;
  if (now && !now.in_stock && r.stock) count.back++;
  if (!oldest || r.at < oldest) oldest = r.at;
  items.push({ name: l.products.name_ar, url: l.url, price: r.price, old_price: r.was && r.was > r.price ? r.was : null, qty: l.qty, pack_count: l.pack_count,
    unit: l.products.unit as Item['unit'], category: l.products.category, image: null, in_stock: r.stock, external_id: l.external_id, match_key: l.products.match_key } as Item);
}
console.log(`${STORE}: ${listings.length} on the site, ${rows.size} in the table, ${items.length} to send, oldest reading ${oldest}`, count);
if (items.length < listings.length / 2) throw new Error('less than half of the items found in the table: nothing sent');

const since = new Date(Date.now() - 60_000).toISOString();
await sendItems(STORE, items);
if (!process.env.DRY_RUN && token) {
  // Stamped with the time the prices were read, not loaded (rule 5).
  const res = await fetch(`${url}/rest/v1/rpc/set_load_time`, { method: 'POST', headers, body: JSON.stringify({ p_token: token, p_store: STORE, p_since: since, p_taken: oldest }) });
  console.log(`stamped ${oldest}: ${res.status} ${(await res.text()).slice(0, 200)}`);
  if (!res.ok) process.exitCode = 1;
}
