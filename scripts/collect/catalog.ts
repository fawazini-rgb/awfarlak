// Big catalogues read from their sitemaps, one product page at a time (robots.txt respected by politeGet).
// Each page carries schema.org Product data (name, price, stock), so no guessing from the layout.
// Pages are read in order: never read before, then the longest ago. What was read when is kept in
// a state file (actions/cache) so a run picks up where the last one stopped.
// Usage: node --experimental-strip-types scripts/collect/catalog.ts <cityhyper|drops>
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { declaredSitemapGet, decodeEntities, politeGet, type Item } from './lib.ts';
import { sendItems } from './send.ts';
import { productFromLd } from './ld.ts';
import { shownListings } from './shown.ts';

type Source = {
  store: string;
  sitemap: string;
  /** Which sub-sitemaps hold product pages (the rest are categories, pages...). */
  maps?: RegExp;
  /** Which sitemap URLs are product pages worth reading (Arabic, current phase). */
  keep: (url: string) => boolean;
  /** Optional rewrite of a sitemap URL, e.g. to its Arabic page. */
  map?: (url: string) => string;
  /** The site whose robots.txt names this sitemap, when the sitemap sits on another host (a CDN). */
  declaredBy?: string;
};

const SOURCES: Record<string, Source> = {
  // City Hypermarket: every Arabic product page (all departments since 2026-12-21).
  cityhyper: {
    store: 'cityhyper',
    sitemap: 'https://www.cityhyper.com/ar/sitemap.xml',
    maps: /\/sitemap\/products-/,
    keep: (u) => /^https:\/\/www\.cityhyper\.com\/ar\//.test(u),
  },
  // Drops: quick grocery delivery; product URLs carry no name, so every Arabic product page is read.
  drops: {
    store: 'drops',
    sitemap: 'https://drops.me/sitemap.xml',
    keep: (u) => /\/ar-kw\/p\//.test(u),
  },
  // Mumzworld (Kuwait, Arabic): mother and baby shop, every product (all departments since 2026-12-21).
  mumzworld: {
    store: 'mumzworld',
    sitemap: 'https://www.mumzworld.com/media/sitemaps/kw-ar/sitemap_index.xml',
    maps: /sitemap_product_/,
    keep: (u) => /\/kw-ar\//.test(u),
  },
  // Abyat (Kuwait): home, furniture, tools, garden, appliances; about 38k products. Sitemap lists English pages, read the Arabic ones.
  abyat: {
    store: 'abyat',
    sitemap: 'https://www.abyat.com/sitemap.xml',
    maps: /\/products_\d+\.xml/,
    keep: (u) => /\/kw\/(en|ar)\/products\//.test(u),
    map: (u) => u.replace('/kw/en/', '/kw/ar/'),
  },
  // Xcite (Alghanim, Kuwait): electronics and appliances; Arabic Kuwait pages end in /p. robots.txt allows them.
  xcite: {
    store: 'xcite',
    sitemap: 'https://www.xcite.com/sitemaps/sitemap-pdps.xml',
    keep: (u) => /^https:\/\/www\.xcite\.com\/ar-KW\/.+\/p$/.test(u),
  },
  // Best Al-Yousifi (Kuwait): electronics and appliances. robots.txt invites AI assistants to read products.
  best: {
    store: 'best',
    sitemap: 'https://best.com.kw/sitemap.xml',
    maps: /sitemap-products-ar\.xml/,
    keep: (u) => /best\.com\.kw\/ar\//.test(u) && !/\?/.test(u),
  },
  // Lil'Baby (Kuwait): small baby shop, Arabic product pages.
  // Ana Ninja (Kuwait, Arabic), added at Fawaz's request on 2026-12-22. Its robots.txt (ananinja.com) names a gzipped
  // sitemap on its CDN; Kuwait Arabic category maps list the product pages. Restaurants, beauty and pharmacy
  // pages are disallowed there and stay unread (politeGet checks every page).
  ananinja: {
    store: 'ananinja',
    sitemap: 'https://web-assets.ananinja.com/sitemaps/sitemap.xml.gz',
    maps: /\/sitemaps\/kw\/ar\/category\//,
    keep: (u) => /^https:\/\/ananinja\.com\/kw\/ar\/product\//.test(u),
    declaredBy: 'https://ananinja.com',
  },
  lilbaby: {
    store: 'lilbaby',
    sitemap: 'https://lil-baby.com/sitemap-products-ar.xml',
    keep: (u) => /\/ar\/products\//.test(u),
  },
};

const STATE_DIR = process.env.CATALOG_STATE_DIR ?? '/tmp/catalog-state';
const MINUTES = Number(process.env.CATALOG_MINUTES ?? 100);

async function sitemapUrls(index: string, maps?: RegExp, declaredBy?: string): Promise<string[]> {
  const get = (u: string) => (declaredBy ? declaredSitemapGet(u, declaredBy, index) : politeGet(u));
  const top = await get(index);
  if (!top) return [];
  const locs = [...top.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decodeEntities(m[1]));
  if (!/<sitemapindex/.test(top)) return locs;
  const out: string[] = [];
  for (const map of locs.filter((l) => !maps || maps.test(l))) {
    const xml = await get(map);
    if (xml) for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) out.push(decodeEntities(m[1]));
  }
  return out;
}

const which = process.argv[2];
const src = SOURCES[which];
if (!src) throw new Error(`unknown catalogue: ${which} (${Object.keys(SOURCES).join(', ')})`);

// The store row must exist before anything can be sent (Fawaz adds it with SQL).
if (!process.env.DRY_RUN && process.env.SUPABASE_URL) {
  const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/stores?select=id&id=eq.${src.store}`, { headers: { apikey: process.env.SUPABASE_ANON_KEY ?? '' } });
  if (!r.ok || !((await r.json()) as unknown[]).length) {
    console.log(`${src.store}: store row missing (run supabase/migrations/0015_cityhyper_drops.sql); nothing read`);
    process.exit(0);
  }
}

mkdirSync(STATE_DIR, { recursive: true });
const stateFile = `${STATE_DIR}/${src.store}.json`;
const seen: Record<string, number> = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')) : {};
// A dry run reads but must not mark pages as done.
const save = () => { if (!process.env.DRY_RUN) writeFileSync(stateFile, JSON.stringify(seen)); };

const all = [...new Set(await sitemapUrls(src.sitemap, src.maps, src.declaredBy))];
const bySection = new Map<string, number>();
for (const u of all) { const k = new URL(u).pathname.split('/').filter(Boolean).slice(0, 2).join('/'); bySection.set(k, (bySection.get(k) ?? 0) + 1); }
console.log('sections:', [...bySection].filter(([, n]) => n > 50).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, n]) => `${k} ${n}`).join(' | '));
const urls = [...new Set(all.filter(src.keep).map((u) => (src.map ? src.map(u) : u)))];
urls.sort((a, b) => (seen[a] ?? 0) - (seen[b] ?? 0));
// What the site shows is read first, longest unread first, with one page in five for the rest of the catalogue. In plain
// order City Hyper's 17,000 shown prices waited behind 23,000 sold-out pages: 68% were over 3 days old (2026-12-26).
const onSite = await shownListings(src.store);
if (onSite?.length) {
  const shownUrls = new Set(onSite.map((s) => s.url));
  const first = urls.filter((u) => shownUrls.has(u)), rest = urls.filter((u) => !shownUrls.has(u));
  urls.length = 0;
  while (first.length || rest.length) urls.push(...first.splice(0, 4), ...rest.splice(0, 1));
  console.log(`${src.store}: ${onSite.length} on the site now, read before the rest`);
}
console.log(`${src.store}: ${urls.length} product pages in the sitemap, ${urls.filter((u) => !seen[u]).length} never read`);

const deadline = Date.now() + MINUTES * 60_000;
let batch: Item[] = [], read = 0, kept = 0, noData = 0;
const flush = async () => {
  if (batch.length) await sendItems(src.store, batch);
  kept += batch.length;
  batch = [];
  save();
};
for (const url of urls) {
  if (Date.now() > deadline) break;
  let html: string | null = null;
  try { html = await politeGet(url); } catch (e) { console.log((e as Error).message); break; }
  // An empty or failed page is not marked as read, so it is tried again first next run.
  if (html) seen[url] = Date.now();
  read++;
  const it = html && productFromLd(html, url);
  if (!it) {
    if (++noData <= 3) console.log(`no product data: ${url} (page ${html ? html.length + ' chars' : 'missing'}${html ? ', ld blocks ' + (html.match(/ld\+json/g)?.length ?? 0) : ''})`);
  } else batch.push(it);
  if (batch.length >= 200) await flush();
}
await flush();
console.log(`${src.store}: read ${read} pages (${noData} without product data), sent ${kept} products`);
