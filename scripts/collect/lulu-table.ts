// Store tables from Fawaz's own files (Lulu: Markets/lulu, 2026-12-23; Sultan Center: his agent ذيب٢, 2026-12-24),
// loaded at his request. STORE picks the store (default lulu).
// The table lives in the private backups repo; the workflow checks it out to LULU_TABLE.
// Each row: { dept, name, price, was, ean, brand, sku, date, link }. Barcode joins the same product across stores.
import { readFileSync } from 'node:fs';
import { makeItem, mapCategory, normalizeGtin, type Item } from './lib.ts';
import { sendItems } from './send.ts';

type Row = { dept: string; name: string; price: number; was: number | null; ean: string; brand: string | null; sku: string; link: string };
const STORE = process.env.STORE ?? 'lulu';
const SITE: Record<string, string> = { lulu: 'https://gcc.luluhypermarket.com/', sultan: 'https://www.sultan-center.com/', nader: 'https://www.al-nader.com/', phonelogo: 'https://phonelogo.com/' };
const rows = JSON.parse(readFileSync(process.env.LULU_TABLE ?? 'lulu.json', 'utf8')) as Row[];
const items: Item[] = [];
const seen = new Set<string>();
for (const r of rows) {
  const price = Number(r.price);
  if (!r.name || !(price > 0) || !r.link?.startsWith(SITE[STORE]) || seen.has(r.sku)) continue;
  seen.add(r.sku);
  const was = Number(r.was);
  items.push(makeItem({
    name: r.name.trim(), url: r.link, price, old_price: was > price ? was : null,
    category: mapCategory(`${r.dept} ${r.name}`), image: null, in_stock: true,
    external_id: r.sku ? `sku:${r.sku}` : null, gtin: normalizeGtin(r.ean),
  }));
}
console.log(`${STORE} table: ${rows.length} rows, ${items.length} items, ${items.filter((i) => i.gtin).length} with barcode`);
await sendItems(STORE, items);
