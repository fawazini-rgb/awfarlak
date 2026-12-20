// Price collector. Usage:
//   SUPABASE_URL=... SUPABASE_ANON_KEY=... INGEST_TOKEN=... node --experimental-strip-types scripts/collect/run.ts [maqadhe|sheeel|all]
// DRY_RUN=1 prints what would be sent.
import type { Item } from './lib.ts';
import { collectD4D, D4D_STORES } from './d4d.ts';
import { refineWithAI } from './ai.ts';
import { collectUploads } from './uploads.ts';
import { collectInstagram } from './instagram.ts';
import { collectMaqadhe, collectSheeel } from './magento.ts';

const SOURCES: Record<string, () => Promise<Item[]>> = {
  maqadhe: () => collectMaqadhe(),
  sheeel: () => collectSheeel(),
};

import { inScope } from '../../src/lib/taxonomy.ts';

async function send(store: string, all: Item[]) {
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

/** Product ids already stored for flyer stores, so each run only opens new products. */
async function seenFlyerIds(): Promise<Set<string>> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return new Set();
  const ids = Object.values(D4D_STORES).map((s) => s.id).join(',');
  const res = await fetch(`${url}/rest/v1/listings?select=external_id&store_id=in.(${ids})&external_id=not.is.null&limit=20000`, {
    headers: { apikey: key, authorization: `Bearer ${key}` },
  });
  return new Set(res.ok ? ((await res.json()) as { external_id: string }[]).map((r) => r.external_id) : []);
}

const which = process.argv[2] ?? 'all';
if (which === 'all' || which === 'd4d') {
  try {
    const byStore = await collectD4D(await seenFlyerIds());
    for (const [store, items] of Object.entries(byStore)) await send(store, await refineWithAI(items));
  } catch (e) {
    console.error('d4d failed:', (e as Error).message);
    process.exitCode = 1;
  }
}
if (which === 'all' || which === 'uploads') {
  try {
    for (const [store, items] of Object.entries(await collectUploads())) await send(store, items);
  } catch (e) {
    console.error('uploads failed:', (e as Error).message);
    process.exitCode = 1;
  }
}
if (which === 'all' || which === 'instagram') {
  try {
    for (const [store, items] of Object.entries(await collectInstagram())) await send(store, items);
  } catch (e) {
    console.error('instagram failed:', (e as Error).message);
    process.exitCode = 1;
  }
}
for (const [store, collect] of Object.entries(SOURCES)) {
  if (which !== 'all' && which !== store) continue;
  try {
    await send(store, await collect());
  } catch (e) {
    console.error(store, 'failed:', (e as Error).message);
    process.exitCode = 1;
  }
}
