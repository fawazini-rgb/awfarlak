// Speed (fixed rule 4): a deploy empties Vercel's cache, so the first home visit after it waited on ~37 reads
// from the database (up to 20 s on 4G, measured 2026-12-23). This opens the live home page once, keeps every
// public read it made (URL -> answer), and writes them to one file on the `images` branch, which GitHub's CDN
// serves worldwide and no deploy empties. The app answers those exact reads from the file (src/lib/snapshot.ts)
// and goes to the database for anything else. Usage: node scripts/maint/home-snapshot.mjs <out.json>
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const out = process.argv[2] ?? 'home.json';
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
  const accept = req.headers()['accept'] ?? '';
  if (accept && !/application\/json|\*\/\*/.test(accept)) return; // single-row answers have another shape
  if (req.headers()['prefer']) return; // counts come in a header, not the body
  jobs.push(r.text().then((t) => { reads[u.pathname + u.search] = t; }).catch(() => {}));
});
await pg.goto('https://www.awfrlkom.com/?snapshot=1');
await pg.waitForTimeout(30000);
await Promise.all(jobs);
await b.close();
const n = Object.keys(reads).length;
if (n < 10) { console.error(`only ${n} reads seen, not writing`); process.exit(1); }
writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), reads }));
console.log(`home snapshot: ${n} reads, ${(JSON.stringify(reads).length / 1024) | 0} KB`);
