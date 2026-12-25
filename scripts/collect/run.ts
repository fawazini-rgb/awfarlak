// Price collector. Usage:
//   SUPABASE_URL=... SUPABASE_ANON_KEY=... INGEST_TOKEN=... node --experimental-strip-types scripts/collect/run.ts [maqadhe|sheeel|makani|blink|levelup|mobile2000|telefonati|astore|kdd|kdcow|uploads|instagram|all]
// DRY_RUN=1 prints what would be sent.
import type { Item } from './lib.ts';
import { collectUploads } from './uploads.ts';
import { collectInstagram } from './instagram.ts';
import { collectKdcow, collectKdd } from './kdd.ts';
import { collectMaqadhe, collectSheeel } from './magento.ts';
import { collectAstore, collectBlink, collectLevelUp, collectMakani, collectMobile2000, collectTelefonati, fullFeedIds } from './shopify.ts';
import { goneFrom, shownListings, soldOut } from './shown.ts';

const SOURCES: Record<string, () => Promise<Item[]>> = {
  maqadhe: () => collectMaqadhe(),
  sheeel: () => collectSheeel(),
  makani: () => collectMakani(),
  blink: () => collectBlink(),
  levelup: () => collectLevelUp(),
  mobile2000: () => collectMobile2000(),
  telefonati: () => collectTelefonati(),
  astore: () => collectAstore(),
  kdd: () => collectKdd(),
  kdcow: () => collectKdcow(),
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
    const feed = fullFeedIds.get(store);
    const shown = feed && (await shownListings(store));
    if (feed && shown) {
      const gone = goneFrom(feed, shown);
      console.log(`${store}: ${gone.length} of ${shown.length} shown products are no longer in the store's catalogue`);
      if (gone.length) await send(store, gone.map(soldOut).filter((i) => i !== null));
    }
  } catch (e) {
    console.error(store, 'failed:', (e as Error).message);
    process.exitCode = 1;
  }
}
