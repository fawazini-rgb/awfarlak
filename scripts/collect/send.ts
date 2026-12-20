// Sends collected items to the ingest_items RPC in chunks (or prints them when DRY_RUN is set).
import type { Item } from './lib.ts';
import { inScope } from '../../src/lib/taxonomy.ts';

export async function sendItems(store: string, all: Item[]) {
  // Current phase: food, drinks, cleaning and personal care only.
  const items = all.filter((i) => inScope(i.name));
  if (items.length < all.length) console.log(`${store}: skipped ${all.length - items.length} out-of-scope items`);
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
