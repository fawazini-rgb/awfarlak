// Speed (fixed rule 4): a deploy empties Vercel's cache, so the first home visit after it waited on ~37 reads
// from the database (up to 20 s on 4G, measured 2026-12-23). This opens the live home page once, keeps every
// public read it made (URL -> answer), and writes them to one file on the `images` branch, which GitHub's CDN
// serves worldwide and no deploy empties. The app answers those exact reads from the file (src/lib/snapshot.ts)
// and goes to the database for anything else. Usage: node scripts/maint/home-snapshot.mjs <out.json> [store id | dept:<id>]
// With a store id it saves that store page's first screen instead (snap/store-<id>.json, Fawaz 2026-12-24).
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const out = process.argv[2] ?? 'home.json';
const dept = process.argv[3]?.startsWith('dept:') ? process.argv[3].slice(5) : undefined; // a department's first screen (snap/dept-<id>.json)
const store = dept ? undefined : process.argv[3];
let stop = false; // a store page goes on loading the rest of the store: only its first screen is kept
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices['iPhone 13'] });
await ctx.addCookies([{ name: 'awf_k', value: process.env.OWNER_KEY ?? '2d9fbec1b883', domain: 'www.awfrlkom.com', path: '/' }]);
const pg = await ctx.newPage();
const reads = {};
const jobs = [];
pg.on('response', (r) => {
  const u = new URL(r.url());
  const req = r.request();
  if (u.hostname !== 'www.awfrlkom.com' || req.method() !== 'GET' || r.status() !== 200) return;
  if (!/^\/api\/(rest\/[a-z_]+|top)$/.test(u.pathname)) return;
  if (store && u.pathname.endsWith('/store_cards_fast') && Number(u.searchParams.get('offset') ?? 0) > 0) stop = true;
  if (stop) return;
  const accept = req.headers()['accept'] ?? '';
  if (accept && !/application\/json|\*\/\*/.test(accept)) return; // single-row answers have another shape
  if (req.headers()['prefer']) return; // counts come in a header, not the body
  jobs.push(r.text().then((t) => { reads[u.pathname + u.search] = t; }).catch(() => {}));
});
await pg.goto(dept ? `https://www.awfrlkom.com/?dept=${encodeURIComponent(dept)}&snapshot=1` : store ? `https://www.awfrlkom.com/?store=${encodeURIComponent(store)}&snapshot=1` : 'https://www.awfrlkom.com/?snapshot=1');
if (dept) {
  // The products are on the page once prices show; a busy database can take a while.
  await pg.waitForFunction(() => (document.body.innerText.match(/د\.ك/g) ?? []).length >= 4, null, { timeout: 60000 }).catch(() => {});
  // «الأكثر مقارنة» goes on loading every compared product (3 MB): keep only what its first screen used.
  if (dept === 'compared') stop = true;
  await pg.waitForTimeout(1500);
} else await pg.waitForTimeout(store ? 15000 : 30000);
await Promise.all(jobs);
await b.close();
const n = Object.keys(reads).length;
if (n < (store || dept ? 2 : 10) || (dept && !Object.keys(reads).some((k) => k.startsWith('/api/rest/product_cards_fast')))) { console.error(`only ${n} reads seen, not writing`); process.exit(1); }
writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), reads }));
console.log(`${dept ?? store ?? 'home'} snapshot: ${n} reads, ${(JSON.stringify(reads).length / 1024) | 0} KB`);
