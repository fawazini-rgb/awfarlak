// Sends collected items to the ingest_items RPC in chunks (or prints them when DRY_RUN is set).
import type { Item } from './lib.ts';

/** Stores Fawaz removed from the site with all their products (2026-12-25): never sent again, whatever reads them. */
export const REMOVED_STORES = new Set(['drops', 'ananinja', 'mumzworld', 'lilbaby', 'gulfmart']);

export async function sendItems(store: string, all: Item[]) {
  if (REMOVED_STORES.has(store)) { console.log(`${store}: removed from the site by Fawaz; nothing sent`); return; }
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
  // Items Fawaz removed for good (table excluded_items, 0049) are never added back.
  const excluded = await loadExcluded(url, key, store);
  const kept = excluded.size ? items.filter((i) => !excluded.has(i.external_id || i.url)) : items;
  if (excluded.size) console.log(`${store}: skipped ${items.length - kept.length} excluded items`);
  // Dedupe by match key (same product listed in two categories).
  const unique = [...new Map(kept.map((i) => [i.match_key + '|' + i.qty + '|' + i.pack_count, i])).values()];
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
  // SEND_PAUSE: ms between batches, for big one-off loads (Disk IO budget).
  const pause = Number(process.env.SEND_PAUSE ?? 0);
  for (let i = 0; i < unique.length; i += 200) {
    if (i && pause) await wait(pause);
    await post(unique.slice(i, i + 200));
  }
  // Offer dates from Instagram posts (Fawaz 2026-12-26, standing rule): start day and the day it was posted.
  const dated = unique.filter((i) => i.external_id && (i.valid_from || i.posted_on))
    .map((i) => ({ external_id: i.external_id, valid_from: i.valid_from ?? null, posted_on: i.posted_on ?? null,
      valid_until: (i as Item & { valid_until?: string | null }).valid_until ?? null }));
  if (dated.length) {
    const res = await fetch(`${url}/rest/v1/rpc/set_offer_dates`, {
      method: 'POST',
      headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ p_token: token, p_store: store, p_rows: dated }),
    }).catch(() => null);
    console.log(store, 'offer dates', res?.status ?? 'network', res ? (await res.text()).slice(0, 100) : '');
  }
  if (failed) {
    const share = failed / unique.length;
    console.log(`::warning::${store}: ${failed} of ${unique.length} items not saved (database busy); they are read again next cycle`);
    if (share > 0.1) process.exitCode = 1;
  }
}

const excludedCache = new Map<string, Set<string>>();
async function loadExcluded(url: string, key: string, store: string): Promise<Set<string>> {
  if (excludedCache.has(store)) return excludedCache.get(store)!;
  const keys = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const res = await fetch(`${url}/rest/v1/excluded_items?select=key&store_id=eq.${encodeURIComponent(store)}&order=key`, {
      headers: { apikey: key, authorization: `Bearer ${key}`, range: `${from}-${from + 999}` },
    }).catch(() => null);
    if (!res?.ok) break; // table missing or busy: send everything, as before
    const rows = (await res.json()) as { key: string }[];
    for (const r of rows) keys.add(r.key);
    if (rows.length < 1000) break;
  }
  excludedCache.set(store, keys);
  return keys;
}
