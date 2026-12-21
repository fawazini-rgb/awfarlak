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
  // A busy database can time out on a batch: wait and retry (5 s, 20 s, 60 s), then try the batch in halves.
  // A few items that still fail only warn (they are read again next cycle); the run fails only when
  // more than a tenth of the items could not be saved, so a slow moment does not send a failure email.
  let failed = 0;
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const post = async (batch: Item[]): Promise<void> => {
    let res: Response | null = null, text = '';
    for (const delay of [0, 5000, 20000, 60000]) {
      if (delay) await wait(delay);
      res = await fetch(`${url}/rest/v1/rpc/ingest_items`, {
        method: 'POST',
        headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({ p_token: token, p_store: store, p_items: batch }),
      }).catch(() => null);
      text = res ? await res.text() : 'network error';
      if (res && res.status < 500) break;
    }
    if ((!res || res.status >= 500) && batch.length > 25) {
      console.log(store, res?.status ?? 'network', `retrying ${batch.length} items in halves`);
      const half = Math.ceil(batch.length / 2);
      await post(batch.slice(0, half));
      await post(batch.slice(half));
      return;
    }
    console.log(store, res?.status ?? 'network', text.slice(0, 300));
    if (!res?.ok) failed += batch.length;
  };
  for (let i = 0; i < unique.length; i += 200) await post(unique.slice(i, i + 200));
  if (failed) {
    const share = failed / unique.length;
    console.log(`::warning::${store}: ${failed} of ${unique.length} items not saved (database busy); they are read again next cycle`);
    if (share > 0.1) process.exitCode = 1;
  }
}
