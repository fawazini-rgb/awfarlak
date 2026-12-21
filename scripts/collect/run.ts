// Price collector. Usage:
//   SUPABASE_URL=... SUPABASE_ANON_KEY=... INGEST_TOKEN=... node --experimental-strip-types scripts/collect/run.ts [maqadhe|sheeel|makani|blink|levelup|uploads|instagram|all]
// DRY_RUN=1 prints what would be sent.
import type { Item } from './lib.ts';
import { collectUploads } from './uploads.ts';
import { collectInstagram } from './instagram.ts';
import { collectMaqadhe, collectSheeel } from './magento.ts';
import { collectBlink, collectLevelUp, collectMakani } from './shopify.ts';

const SOURCES: Record<string, () => Promise<Item[]>> = {
  maqadhe: () => collectMaqadhe(),
  sheeel: () => collectSheeel(),
  makani: () => collectMakani(),
  blink: () => collectBlink(),
  levelup: () => collectLevelUp(),
};

import { sendItems as send } from './send.ts';


const which = process.argv[2] ?? 'all';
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
    // Meta sometimes blocks the app for a while; warn without failing the whole run (and emailing Fawaz).
    console.log(`::warning::instagram skipped: ${(e as Error).message}`);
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
