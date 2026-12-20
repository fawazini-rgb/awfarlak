// Big catalogues read from their sitemaps, one product page at a time (robots.txt respected by politeGet).
// Each page carries schema.org Product data (name, price, stock), so no guessing from the layout.
// Pages are read in order: never read before, then the longest ago. What was read when is kept in
// a state file (actions/cache) so a run picks up where the last one stopped.
// Usage: node --experimental-strip-types scripts/collect/catalog.ts <cityhyper|drops>
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { decodeEntities, politeGet, type Item } from './lib.ts';
import { strictlyInScope } from '../../src/lib/taxonomy.ts';
import { sendItems } from './send.ts';
import { productFromLd } from './ld.ts';

type Source = {
  store: string;
  sitemap: string;
  /** Which sub-sitemaps hold product pages (the rest are categories, pages...). */
  maps?: RegExp;
  /** Which sitemap URLs are product pages worth reading (Arabic, current phase). */
  keep: (url: string) => boolean;
};

const SOURCES: Record<string, Source> = {
  // City Hypermarket: category is in the path; read groceries, fresh food and everyday care only.
  cityhyper: {
    store: 'cityhyper',
    sitemap: 'https://www.cityhyper.com/ar/sitemap.xml',
    maps: /\/sitemap\/products-/,
    keep: (u) => /^https:\/\/www\.cityhyper\.com\/ar\//.test(u) && !/\/ar\/(home-living|electronics?|mobiles?|computers?|appliances?|[a-z-]*-appliances|toys?|fashion|clothing|apparel|stationery|sports?|automotive|garden|furniture|luggage|footwear|jewel[a-z]*|watches)\//.test(u),
  },
  // Drops: quick grocery delivery; product URLs carry no name, so every Arabic product page is read.
  drops: {
    store: 'drops',
    sitemap: 'https://drops.me/sitemap.xml',
    keep: (u) => /\/ar-kw\/p\//.test(u),
  },
  // Mumzworld (Kuwait, Arabic): mother and baby shop; only baby food, milk, diapers, wipes and baby care by URL words.
  mumzworld: {
    store: 'mumzworld',
    sitemap: 'https://www.mumzworld.com/media/sitemaps/kw-ar/sitemap_index.xml',
    maps: /sitemap_product_/,
    keep: (u) => /\/kw-ar\//.test(u) && /diaper|nappy|nappies|pants|wipes|formula|milk|cereal|puree|pouch|baby-food|snack|biscuit|rusk|shampoo|lotion|cream|wash|soap|powder|sanitizer|detergent|pampers|huggies|molfix|similac|aptamil|nan-|nido|bebelac|cerelac|johnson|sebamed|mustela/.test(u) && !/stroller|car-seat|crib|toy|bottle-warmer|steriliser|sterilizer|pump|monitor|carrier|playmat|trampoline|bag|dress|shoe|tshirt|t-shirt|pajama|bib|blanket/.test(u),
  },
  // Lil'Baby (Kuwait): small baby shop, Arabic product pages.
  lilbaby: {
    store: 'lilbaby',
    sitemap: 'https://lil-baby.com/sitemap-products-ar.xml',
    keep: (u) => /\/ar\/products\//.test(u),
  },
};

const STATE_DIR = process.env.CATALOG_STATE_DIR ?? '/tmp/catalog-state';
const MINUTES = Number(process.env.CATALOG_MINUTES ?? 100);

async function sitemapUrls(index: string, maps?: RegExp): Promise<string[]> {
  const top = await politeGet(index);
  if (!top) return [];
  const locs = [...top.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decodeEntities(m[1]));
  if (!/<sitemapindex/.test(top)) return locs;
  const out: string[] = [];
  for (const map of locs.filter((l) => !maps || maps.test(l))) {
    const xml = await politeGet(map);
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

const all = [...new Set(await sitemapUrls(src.sitemap, src.maps))];
const bySection = new Map<string, number>();
for (const u of all) { const k = new URL(u).pathname.split('/').filter(Boolean).slice(0, 2).join('/'); bySection.set(k, (bySection.get(k) ?? 0) + 1); }
console.log('sections:', [...bySection].filter(([, n]) => n > 50).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, n]) => `${k} ${n}`).join(' | '));
const urls = all.filter(src.keep);
urls.sort((a, b) => (seen[a] ?? 0) - (seen[b] ?? 0));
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
  seen[url] = Date.now();
  read++;
  const it = html && productFromLd(html, url);
  if (!it) {
    if (++noData <= 3) console.log(`no product data: ${url} (page ${html ? html.length + ' chars' : 'missing'}${html ? ', ld blocks ' + (html.match(/ld\+json/g)?.length ?? 0) : ''})`);
  } else if (strictlyInScope(it.name)) batch.push(it);
  if (batch.length >= 200) await flush();
}
await flush();
console.log(`${src.store}: read ${read} pages (${noData} without product data), sent ${kept} in-scope products`);
