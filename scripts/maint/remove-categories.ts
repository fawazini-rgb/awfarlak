// Removes whole kinds of products for good (Fawaz 2026-12-25: all drinks and all spices), in small chunks with
// pauses. Runs after every filing run, so newly collected items of these kinds are removed (and excluded) too.
import { readFileSync } from 'node:fs';
import { REMOVED_GPT, REMOVED_NAMED } from '../../src/lib/taxonomy.ts';
const U = process.env.SUPABASE_URL!, K = process.env.SUPABASE_ANON_KEY!, T = process.env.INGEST_TOKEN!;
const h = { apikey: K, authorization: `Bearer ${K}`, 'content-type': 'application/json' };
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function rpc(name: string, body: object): Promise<number> {
  for (const wait of [0, 10000, 30000, 60000]) {
    if (wait) await pause(wait);
    const res = await fetch(`${U}/rest/v1/rpc/${name}`, { method: 'POST', headers: h, body: JSON.stringify({ p_token: T, ...body }) });
    const t = await res.text();
    if (res.ok) return Number(t);
    if (res.status === 404) { console.log(`${name} missing (run its migration); nothing removed`); process.exit(0); }
    console.log(name, res.status, t.slice(0, 200));
  }
  throw new Error(`${name} kept failing`);
}
let listings = 0;
for (const [gpt, name] of [[REMOVED_GPT, null], ...REMOVED_NAMED.map((x) => [[x.gpt], x.name] as const)] as const) {
  for (;;) {
    const n = await rpc('remove_category_chunk', { p_gpt: gpt, p_limit: 1000, p_name: name });
    listings += n;
    if (n < 1000) break;
    await pause(1500);
  }
}
const keep = (JSON.parse(readFileSync('scripts/maint/index-basket.json', 'utf8')) as { id: number }[]).map((b) => b.id);
let products = 0;
for (;;) {
  const n = await rpc('delete_orphan_products', { p_keep: keep, p_limit: 1000 });
  products += n;
  if (n < 1000) break;
  await pause(1500);
}
console.log(`removed kinds (Google ${REMOVED_GPT.join(', ')}): ${listings} listings, ${products} products`);
