// Photos from a store table saved by Fawaz's agents (CSV in the private backups repo), for products that have none.
// The item is found by its SKU (external_id "sku:<SKU>") or by its page link. Usage: STORE, TABLE; DRY_RUN=1 only counts.
import { readFileSync } from 'node:fs';
import { parseCsv } from '../collect/csv.ts';

const url = process.env.SUPABASE_URL!, key = process.env.SUPABASE_ANON_KEY!, token = process.env.INGEST_TOKEN!;
const store = process.env.STORE!;
const table = parseCsv(readFileSync(process.env.TABLE!, 'utf8'));
const cols = Object.keys(table[0] ?? {});
const isUrl = (c: string) => table.filter((r) => /^https:\/\//.test(r[c])).length > table.length / 2;
const image = cols.find((c) => /صور|image/i.test(c) && isUrl(c));
const sku = cols.find((c) => /^sku$/i.test(c));
const link = cols.find((c) => c !== image && !/صور|image/i.test(c) && isUrl(c));
console.log(`${store}: ${table.length} rows; columns ${cols.join(' | ')}; photo = ${image}, sku = ${sku}, link = ${link}`);
if (!image || !(sku || link)) throw new Error('no photo column, or nothing to find the item by');

// Which of the store's items have no photo now.
type L = { id: number; external_id: string | null; url: string | null; products: { id: number; image_url: string | null } | null };
const items: L[] = [];
for (let last = 0; ;) {
  const res = await fetch(`${url}/rest/v1/listings?select=id,external_id,url,products(id,image_url)&store_id=eq.${store}&id=gt.${last}&order=id&limit=1000`, { headers: { apikey: key } });
  if (!res.ok) throw new Error(`listings ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const page = (await res.json()) as L[];
  items.push(...page);
  if (page.length < 1000) break;
  last = page[page.length - 1].id;
}
const without = new Set(items.filter((l) => l.products && !l.products.image_url).flatMap((l) => [l.external_id, l.url]).filter(Boolean));
const rows = table.flatMap((r) => {
  const img = r[image];
  if (!/^https:\/\//.test(img)) return [];
  const k = [sku && r[sku] ? `sku:${r[sku]}` : '', link ? r[link] : ''].find((x) => x && without.has(x));
  return k ? [[k, img]] : [];
});
console.log(`${store}: ${items.length} items, ${items.filter((l) => l.products && !l.products.image_url).length} without a photo, ${rows.length} found in the table`, rows.slice(0, 3));
if (process.env.DRY_RUN !== '1') {
  let n = 0;
  for (let i = 0; i < rows.length; i += 200) {
    const res = await fetch(`${url}/rest/v1/rpc/set_listing_images`, {
      method: 'POST', headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ p_token: token, p_store: store, p_rows: rows.slice(i, i + 200) }),
    });
    const t = await res.text();
    if (!res.ok) throw new Error(`set_listing_images ${res.status}: ${t.slice(0, 200)}`);
    n += Number(t);
    await new Promise((r) => setTimeout(r, 2000)); // the database is small (Disk IO warning 2026-12-24)
  }
  console.log(`${store}: ${n} photos added`);
}
