// Tags every product with its browse groups, 1,000 ids per call (retag_products RPC, 0024).
// Run after 0024 and after changing src/lib/taxonomy.ts (with the regenerated group_rules).
const url = process.env.SUPABASE_URL!, key = process.env.SUPABASE_ANON_KEY!, token = process.env.INGEST_TOKEN!;
const top = await fetch(`${url}/rest/v1/products?select=id&order=id.desc&limit=1`, { headers: { apikey: key } }).then((r) => r.json());
const max = (top[0]?.id ?? 0) + 1;
let done = 0, failed = 0;
for (let from = 0; from < max; from += 1000) {
  let ok = false;
  for (const wait of [0, 5000, 20000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    const res = await fetch(`${url}/rest/v1/rpc/retag_products`, {
      method: 'POST',
      headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ p_token: token, p_from: from, p_to: from + 1000 }),
    });
    const t = await res.text();
    if (res.ok) { done += Number(t) || 0; ok = true; break; }
    console.log(from, res.status, t.slice(0, 200));
  }
  if (!ok) failed++;
}
console.log(`retagged ${done} products; ${failed} chunks failed`);
if (failed) process.exitCode = 1;
