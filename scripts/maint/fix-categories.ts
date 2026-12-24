// Saves the category corrections of data/category-fixes.json ([product id, wrong category, right category]).
// The list was made with category-rules.ts from a copy of the catalogue, so this reads only the listed products.
// A product whose category has changed since is left alone.
// Then the pack sizes of data/size-fixes.json ([listing id, quantity, pack, unit]), read with today's parseSize.
// DRY_RUN=1 only prints.
import { readFileSync } from 'node:fs';

const url = process.env.SUPABASE_URL!, key = process.env.SUPABASE_ANON_KEY!, token = process.env.INGEST_TOKEN!;
const dry = process.env.DRY_RUN === '1';
const H = { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' };
const fixes = JSON.parse(readFileSync(new URL('../../data/category-fixes.json', import.meta.url), 'utf8')) as [number, number, number][];

const rows: { id: number; gpt: number }[] = [];
for (let i = 0; i < fixes.length; i += 200) {
  const part = fixes.slice(i, i + 200);
  const res = await fetch(`${url}/rest/v1/products?select=id,gpt_id&id=in.(${part.map((f) => f[0]).join(',')})`, { headers: H });
  if (!res.ok) throw new Error(`products read failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
  const now = new Map(((await res.json()) as { id: number; gpt_id: number | null }[]).map((p) => [p.id, p.gpt_id]));
  for (const [id, from, to] of part) if (now.get(id) === from) rows.push({ id, gpt: to });
}
console.log(`fix-categories: ${rows.length} of ${fixes.length} listed products still have the wrong category`);
if (!dry && rows.length) {
  const res = await fetch(`${url}/rest/v1/rpc/set_product_gpt`, { method: 'POST', headers: H, body: JSON.stringify({ p_token: token, p_rows: rows }) });
  if (!res.ok) throw new Error(`save failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
  console.log(`fix-categories: saved`);
}

const sizes = JSON.parse(readFileSync(new URL('../../data/size-fixes.json', import.meta.url), 'utf8')) as [number, number, number, string][];
console.log(`fix-categories: ${sizes.length} pack sizes to correct`);
if (!dry) {
  const res = await fetch(`${url}/rest/v1/rpc/set_listing_sizes`, { method: 'POST', headers: H,
    body: JSON.stringify({ p_token: token, p_rows: sizes.map(([id, qty, pack, unit]) => ({ id, qty, pack, unit })) }) });
  if (!res.ok) throw new Error(`sizes failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
  // Products sold by several stores are left out by the function: their next collection corrects them.
  console.log(`fix-categories: ${await res.text()} pack sizes saved`);
}
