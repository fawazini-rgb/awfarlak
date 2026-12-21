// Rebuilds the ready copy of the store comparison (product_compare_fast, 0025). Run after each collection.
const url = process.env.SUPABASE_URL!, key = process.env.SUPABASE_ANON_KEY!, token = process.env.INGEST_TOKEN!;
for (const wait of [0, 15000, 60000]) {
  if (wait) await new Promise((r) => setTimeout(r, wait));
  const res = await fetch(`${url}/rest/v1/rpc/refresh_compare`, {
    method: 'POST',
    headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ p_token: token }),
  });
  const t = await res.text();
  if (res.ok) { console.log(`comparison rebuilt: ${t} products`); process.exit(0); }
  console.log(res.status, t.slice(0, 300));
}
console.log('::warning::comparison not rebuilt; the site keeps the previous copy');
