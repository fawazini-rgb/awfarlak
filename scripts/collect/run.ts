// Price collector. Usage:
//   SUPABASE_URL=... SUPABASE_ANON_KEY=... INGEST_TOKEN=... node --experimental-strip-types scripts/collect/run.ts [maqadhe|sheeel|all]
// DRY_RUN=1 prints what would be sent.
import type { Item } from './lib.ts';
import { collectMaqadhe, collectSheeel } from './magento.ts';

const SOURCES: Record<string, () => Promise<Item[]>> = {
  maqadhe: () => collectMaqadhe(),
  sheeel: () => collectSheeel(),
};

async function send(store: string, items: Item[]) {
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

const which = process.argv[2] ?? 'all';
for (const [store, collect] of Object.entries(SOURCES)) {
  if (which !== 'all' && which !== store) continue;
  try {
    await send(store, await collect());
  } catch (e) {
    console.error(store, 'failed:', (e as Error).message);
    process.exitCode = 1;
  }
}
