// Store tables from Fawaz's own files (Lulu: Markets/lulu, 2026-12-23; Sultan Center: his agent ذيب٢, 2026-12-24),
// loaded at his request. STORE picks the store (default lulu).
// The table lives in the private backups repo; the workflow checks it out to LULU_TABLE.
// Each row: { dept, name, price, was, ean, brand, sku, date, link }, and optionally image and gpt (Google category id,
// set from the store's own section so no AI filing is needed). Barcode joins the same product across stores.
// TAKEN: when the prices were read (ISO time). They are stamped with it, not with the load time (rule 5; needs 0055).
import { readFileSync } from 'node:fs';
import { makeItem, mapCategory, matchKey, normalizeGtin, westernDigits, type Item } from './lib.ts';
import { sendItems } from './send.ts';

type Row = { dept: string; name: string; price: number; was: number | null; ean: string; brand: string | null; sku: string; link: string; image?: string | null; gpt?: number | null; nums?: boolean };
const STORE = process.env.STORE ?? 'lulu';
const SITE: Record<string, string> = { lulu: 'https://gcc.luluhypermarket.com/', sultan: 'https://www.sultan-center.com/', nader: 'https://www.al-nader.com/', phonelogo: 'https://phonelogo.com/', xcite: 'https://www.xcite.com/', best: 'https://best.com.kw/', eureka: 'https://www.eureka.com.kw/', jarir: 'https://www.jarir.com/' };
const rows = JSON.parse(readFileSync(process.env.LULU_TABLE ?? 'lulu.json', 'utf8')) as Row[];
// Devices are told apart by their numbers (iPhone 128 / 256 GB, fridge 200 / 400 L), which the grocery key leaves out,
// and are sold by the piece. A grocery row can ask for the same with "nums" (nappies size 1 / size 4).
const DEVICES = new Set(['xcite', 'best', 'eureka', 'jarir']);
const numbers = (name: string) => (westernDigits(name).toLowerCase().match(/[a-z]*\d+(?:\.\d+)?[a-z]*/g) ?? []).sort().join(' ');
const items: Item[] = [];
const seen = new Set<string>();
for (const r of rows) {
  const price = Number(r.price);
  if (!r.name || !(price > 0) || !r.link?.startsWith(SITE[STORE]) || seen.has(r.sku || r.link)) continue;
  seen.add(r.sku || r.link);
  const was = Number(r.was);
  const item = makeItem({
    name: r.name.trim(), url: r.link, price, old_price: was > price ? was : null,
    category: mapCategory(`${r.dept} ${r.name}`), image: r.image ?? null, in_stock: true,
    external_id: r.sku ? `sku:${r.sku}` : null, gtin: normalizeGtin(r.ean),
  });
  if (DEVICES.has(STORE)) Object.assign(item, { qty: 1, pack_count: 1, unit: 'pc', match_key: matchKey(item.name, { qty: 1, pack: 1, unit: 'pc' }) });
  if (DEVICES.has(STORE) || r.nums) item.match_key += ` #${numbers(item.name)}`;
  items.push(item);
}
console.log(`${STORE} table: ${rows.length} rows, ${items.length} items, ${items.filter((i) => i.gtin).length} with barcode`);
const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_ANON_KEY, token = process.env.INGEST_TOKEN;
const live = !process.env.DRY_RUN && url && key && token;
const headers = { apikey: key!, authorization: `Bearer ${key}`, 'content-type': 'application/json' };
const rpc = async (name: string, body: object) => {
  const res = await fetch(`${url}/rest/v1/rpc/${name}`, { method: 'POST', headers, body: JSON.stringify({ p_token: token, ...body }) });
  return { ok: res.ok, text: `${res.status} ${(await res.text()).slice(0, 200)}` };
};

// SINCE is only given to stamp an earlier load again (nothing is sent then).
const again = process.env.SINCE;
const since = again || new Date(Date.now() - 60_000).toISOString();
if (!again) await sendItems(STORE, items);

if (live && !again && rows.some((r) => r.gpt)) {
  const gptOf = new Map(rows.filter((r) => r.gpt).flatMap((r) => [[r.link, r.gpt!]] as [string, number][]));
  const found = new Map<number, number>();
  for (let last = 0; ;) {
    const res = await fetch(`${url}/rest/v1/listings?select=id,url,products(id,gpt_id)&store_id=eq.${STORE}&id=gt.${last}&order=id&limit=1000`, { headers });
    if (!res.ok) throw new Error(`listings ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const page = (await res.json()) as { id: number; url: string | null; products: { id: number; gpt_id: number | null } | null }[];
    for (const l of page) if (l.products && l.products.gpt_id == null && gptOf.has(l.url ?? '')) found.set(l.products.id, gptOf.get(l.url!)!);
    if (page.length < 1000) break;
    last = page.at(-1)!.id;
  }
  const filed = [...found].map(([id, gpt]) => ({ id, gpt }));
  for (let i = 0; i < filed.length; i += 500) {
    const r = await rpc('set_product_gpt', { p_rows: filed.slice(i, i + 500) });
    if (!r.ok) console.log('::warning::set_product_gpt', r.text);
    await new Promise((ok) => setTimeout(ok, 2000));
  }
  console.log(`${STORE}: ${filed.length} products filed by the store's own section`);
}

if (live && process.env.TAKEN) {
  const r = await rpc('set_load_time', { p_store: STORE, p_since: since, p_taken: process.env.TAKEN });
  console.log(r.ok ? `${STORE}: prices stamped ${process.env.TAKEN} (${r.text})` : `::warning::prices keep the load time: ${r.text}. Run again with since=${since} after 0055`);
}
