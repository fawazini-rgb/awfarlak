// Sends collected items to the ingest_items RPC in chunks (or prints them when DRY_RUN is set).
import type { Item } from './lib.ts';

export async function sendItems(store: string, all: Item[]) {
  // All categories are collected (Fawaz 2026-12-21).
  // A size that rounds to 0 (e.g. "0.0004 kg") breaks the whole batch in the database: count it as one piece instead.
  const items = all.filter((i) => i.price > 0).map((i) => (i.qty > 0 && Number(i.qty.toFixed(3)) > 0 && i.pack_count >= 1 ? i : { ...i, qty: 1, unit: 'pc' as const, pack_count: Math.max(1, Math.round(i.pack_count) || 1) }));
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  const token = process.env.INGEST_TOKEN;
  if (process.env.DRY_RUN || !url || !key || !token) {
    console.log(`[dry run] ${store}: ${items.length} items`);
    for (const i of items.slice(0, 15)) console.log(`  ${i.price.toFixed(3)} KWD | ${i.qty}${i.unit} x${i.pack_count} | ${i.category} | ${i.name}`);
    return;
  }
  // Dedupe by match key (same product listed in two categories).
  const unique = [...new Map(items.map((i) => [i.match_key + '|' + i.qty + '|' + i.pack_count, i])).values()];
  for (let i = 0; i < unique.length; i += 200) {
    const res = await fetch(`${url}/rest/v1/rpc/ingest_items`, {
      method: 'POST',
      headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ p_token: token, p_store: store, p_items: unique.slice(i, i + 200) }),
    });
    console.log(store, res.status, await res.text());
    if (!res.ok) process.exitCode = 1;
  }
}
