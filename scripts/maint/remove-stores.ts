// Removes whole stores with all their products (Fawaz 2026-12-25), in small chunks with pauses so the database
// is not overloaded. Then deletes products no store sells any more (the price index basket's are kept).
// STORES=a,b,c. The comparison is rebuilt by the next scheduled classify run.
import { readFileSync } from 'node:fs';
const U = process.env.SUPABASE_URL!, K = process.env.SUPABASE_ANON_KEY!, T = process.env.INGEST_TOKEN!;
const h = { apikey: K, authorization: `Bearer ${K}`, 'content-type': 'application/json' };
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function rpc(name: string, body: object): Promise<number> {
  for (const wait of [0, 10000, 30000, 60000]) {
    if (wait) await pause(wait);
    const res = await fetch(`${U}/rest/v1/rpc/${name}`, { method: 'POST', headers: h, body: JSON.stringify({ p_token: T, ...body }) });
    const t = await res.text();
    if (res.ok) return Number(t);
    console.log(name, res.status, t.slice(0, 200));
  }
  throw new Error(`${name} kept failing`);
}
for (const store of (process.env.STORES ?? '').split(',').map((s) => s.trim()).filter(Boolean)) {
  let total = 0;
  for (;;) {
    const n = await rpc('remove_store_chunk', { p_store: store, p_limit: 1000 });
    if (n < 0) break;
    total += n;
    await pause(1500);
  }
  console.log(`${store}: ${total} listings and the store removed`);
}
const keep = (JSON.parse(readFileSync('scripts/maint/index-basket.json', 'utf8')) as { id: number }[]).map((b) => b.id);
let orphans = 0;
for (;;) {
  const n = await rpc('delete_orphan_products', { p_keep: keep, p_limit: 1000 });
  orphans += n;
  if (n < 1000) break;
  await pause(1500);
}
console.log(`products no store sells any more, deleted: ${orphans}`);
