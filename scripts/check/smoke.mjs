// Opens the built site (dist/) the way a phone does and fails if a page crashes or stays blank.
// Pages opened straight from a link (/product/…, /basket, /settings) went blank on 2026-12-23, so each one is
// checked from a fresh tab. Usage: npx expo export -p web && node scripts/check/smoke.mjs [dist folder]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright'); // require() also finds a global install (NODE_PATH)

const root = process.argv[2] ?? 'dist';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.ico': 'image/x-icon' };
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  for (const f of [join(root, path), join(root, path + '.html'), join(root, 'index.html')]) {
    try { const body = await readFile(f); res.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }); return res.end(body); } catch {}
  }
  res.writeHead(404).end();
}).listen(0);
const base = `http://localhost:${server.address().port}`;

// Each page and a word that must show on it once it has rendered.
const pages = [['/', 'الاستهلاكي'], ['/product/8146', 'المقارنة'], ['/?dept=favs', 'المفضلة'], ['/basket', 'سلة المقاضي'], ['/settings', 'الإعدادات'], ['/price-index', 'مؤشر غلاء الكويت'], ['/scan', 'امسح الباركود'], ['/add', 'أضف سعر']];
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'] });
let failed = 0;
for (const [path, word] of pages) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + path);
  const shown = await page.waitForFunction((w) => document.body.innerText.includes(w), word, { timeout: 15000 }).then(() => true, () => false);
  const ok = shown && !errors.length;
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${path}${shown ? '' : ` (no «${word}»)`}${errors.length ? ` error: ${errors[0].slice(0, 160)}` : ''}`);
  await page.close();
}
await browser.close();
server.close();
if (failed) { console.log(`${failed} page(s) broken`); process.exit(1); }
