// Price-drop alerts (fixed rule 6): compares each followed product with its prices at the last check and notifies its
// followers of real drops (src/lib/alerts-rule.ts). Runs after each collection (.github/workflows/price-alerts.yml).
// Web Push: free, sent through the phone's or browser's own notification service. ALERTS_DRY=1 prints and changes nothing.
import { generateVAPIDKeys, sendNotification } from 'web-push';

import { decide, messages, type Drop, type Pending, type Snap, type Watched } from '../../src/lib/alerts-rule.ts';

const url = process.env.SUPABASE_URL!, key = process.env.SUPABASE_ANON_KEY!, token = process.env.INGEST_TOKEN!;
const dry = process.env.ALERTS_DRY === '1' || process.env.ALERTS_DRY === 'true';

async function rpc<T>(name: string, args: object = {}): Promise<T> {
  let last = '';
  for (const wait of [0, 5000, 20000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    try {
      const res = await fetch(`${url}/rest/v1/rpc/${name}`, {
        method: 'POST', headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({ p_token: token, ...args }),
      });
      if (res.ok) return (await res.json()) as T;
      last = `${res.status} ${(await res.text()).slice(0, 200)}`;
    } catch (e) { last = String(e); }
  }
  throw new Error(`${name}: ${last}`);
}

type Keys = { public: string; private: string };
let keys = await rpc<Keys | null>('push_key_pair');
if (!keys && !dry) {
  const k = generateVAPIDKeys();
  keys = await rpc<Keys>('push_key_pair', { p_public: k.publicKey, p_private: k.privateKey });
  console.log('notification keys made');
}

type Watch = { owner: string; productId: number; snap: Snap[]; snapAt: string; pending: Pending | null; lastDrop: Drop | null };
type Prod = Watched & { id: number; name: string; offers: Snap[] };
type Device = { device: string; owner: string; endpoint: string; keys: { p256dh: string; auth: string } };
const now = Date.now();
const { watches, products, devices } = await rpc<{ watches: Watch[]; products: Prod[]; devices: Device[] }>('watches_load');
const byId = new Map(products.map((p) => [p.id, p]));

// The repository is public, so are these logs: products and prices only, never who follows them.
const updates: Watch[] = [];
const drops = new Map<string, { id: number; name: string; drop: Drop; update: Watch }[]>();
let waiting = 0;
for (const w of watches) {
  const p = byId.get(w.productId);
  if (!p) continue;
  const d = decide(w, p.offers, p, now);
  if (d.pending) waiting++;
  const update: Watch = {
    owner: w.owner, productId: w.productId, pending: d.pending ?? null, lastDrop: d.drop ?? w.lastDrop,
    ...(d.rebase ? { snap: p.offers, snapAt: new Date(now).toISOString() } : { snap: w.snap, snapAt: w.snapAt }),
  };
  if (d.drop) {
    console.log(`drop: ${p.name}: ${d.drop.was.toFixed(3)} -> ${d.drop.price.toFixed(3)} (${d.drop.store})`);
    drops.set(w.owner, [...(drops.get(w.owner) ?? []), { id: p.id, name: p.name, drop: d.drop, update }]);
  } else updates.push(update);
}

const dead: string[] = [];
let sent = 0, failed = 0;
for (const [owner, list] of dry ? [] : drops) {
  const mine = devices.filter((d) => d.owner === owner);
  let reached = 0, broken = 0;
  for (const d of mine) {
    let ok = false;
    for (const m of messages(list)) {
      try {
        await sendNotification({ endpoint: d.endpoint, keys: d.keys }, JSON.stringify(m), {
          vapidDetails: { subject: 'https://www.awfrlkom.com', publicKey: keys!.public, privateKey: keys!.private },
          TTL: 86_400, timeout: 15_000,
        });
        sent++; ok = true;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) { dead.push(d.endpoint); break; } // notifications turned off or app removed
        failed++;
        console.log(`not sent: ${code ?? (e as Error).name}`);
      }
    }
    if (ok) reached++; else if (!dead.includes(d.endpoint)) broken++;
  }
  // Nobody reached although an address exists: the old prices stay saved, so the next run tries again.
  if (reached || !broken) updates.push(...list.map((x) => x.update));
}
if (!dry) for (let i = 0; i === 0 || i < updates.length; i += 200) await rpc('watches_save', { p_updates: updates.slice(i, i + 200), p_dead: i ? [] : dead });
console.log(`${watches.length} follows of ${products.length} products: ${[...drops.values()].flat().length} drops, ${sent} notifications sent, ${failed} failed, ${dead.length} old devices removed, ${waiting} large drops waiting for a second reading${dry ? ' (dry run, nothing sent or saved)' : ''}`);
if (failed && !sent) process.exit(1);
