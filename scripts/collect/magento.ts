// Adapters for the two Magento stores (Maqadhe, Sheeel). Both allow product and category
// pages in robots.txt (checked again on every request by politeGet).
import { decodeEntities, lastGetStatus, makeItem, mapCategory, politeGet, type Item } from './lib.ts';
import { readingQueue, shownListings, soldOut } from './shown.ts';

const attr = (s: string, re: RegExp) => s.match(re)?.[1];

/** Product cards on a Magento category page: name, link, final/old price, image, stock. */
export function parseCategoryPage(html: string, categoryHint: string): Item[] {
  const out: Item[] = [];
  const cards = html.split(/class="item product product-item"|class="product-item-info/).slice(1);
  for (const card of cards) {
    const link = card.match(/class="product-item-link"[^>]*href="([^"]+)"[^>]*>\s*([^<]+)/);
    const final = attr(card, /data-price-amount="([0-9.]+)"[^>]*data-price-type="finalPrice"/);
    if (!link || !final) continue;
    const old = attr(card, /data-price-amount="([0-9.]+)"[^>]*data-price-type="oldPrice"/);
    const img = attr(card, /class="product-image-photo[^"]*"[^>]*src="([^"]+)"/) ?? attr(card, /src="(https:[^"]+\/catalog\/product\/[^"]+)"/);
    const id = attr(card, /data-product-id="(\d+)"/);
    out.push(
      makeItem({
        name: decodeEntities(link[2]),
        url: link[1],
        price: Number(final),
        old_price: old ? Number(old) : null,
        image: img ?? null,
        in_stock: !/out-of-stock|unavailable|stock unavailable/i.test(card),
        external_id: id ?? null,
        category: mapCategory(categoryHint + ' ' + link[2]),
      }),
    );
  }
  return out;
}

/** A Magento product page (schema.org microdata + price box). */
/** Stock from the page's own product data (schema.org availability); the words "غير متوفر" also sit in hidden templates, so they are a last resort. */
export function stockFromPage(html: string): boolean {
  const schema = html.match(/availability"?\s*(?:content\s*=|:)\s*"?(?:https?:\/\/schema\.org\/)?(InStock|OutOfStock|SoldOut|PreOrder|LimitedAvailability)/i)?.[1];
  if (schema) return !/OutOfStock|SoldOut/i.test(schema);
  if (/class="[^"]*stock[^"]*\bin-stock/i.test(html) || /availability-info in-stock/i.test(html)) return true;
  if (/class="[^"]*stock[^"]*\bunavailable|out-of-stock/i.test(html)) return false;
  return true;
}

export function parseProductPage(html: string, url: string): Item | null {
  // Category and landing pages also have an <h1> and prices; only product pages carry this meta.
  if (!/property="product:price:amount"|itemprop="offers"/.test(html)) return null;
  const name = attr(html, /<h1[^>]*>\s*(?:<span[^>]*>)?\s*([^<]+)/);
  const final = attr(html, /data-price-amount="([0-9.]+)"[^>]*data-price-type="finalPrice"/) ?? attr(html, /itemprop="price" content="([0-9.]+)"/);
  if (!name || !final) return null;
  const old = attr(html, /data-price-amount="([0-9.]+)"[^>]*data-price-type="oldPrice"/);
  const img = attr(html, /property="og:image" content="([^"]+)"/) ?? attr(html, /class="gallery-placeholder__image"[^>]*src="([^"]+)"/);
  const crumbs = [...html.matchAll(/class="item [a-z0-9_-]+"[^>]*>\s*<a[^>]*title="([^"]+)"/g)].map((m) => m[1]).join(' ');
  return makeItem({
    name: decodeEntities(name),
    url,
    price: Number(final),
    old_price: old ? Number(old) : null,
    image: img ?? null,
    in_stock: stockFromPage(html),
    external_id: null,
    category: mapCategory(crumbs + ' ' + url + ' ' + name),
  });
}

// ───────────── Maqadhe: category listings (16–36 products per request) ─────────────
const MAQADHE_CATEGORIES = [
  'beverages/water', 'beverages/juices', 'beverages/coffee', 'beverages/tea-hor-drinks', 'beverages/soft-drinks-more',
  'groceries/dairy-eggs', 'groceries/pasta-rice-grains', 'groceries/oils-ghee-vinegar', 'groceries/canned-food',
  'groceries/sugar-spices-herbs', 'groceries/cereals-oats', 'groceries/honey-jam-spreads', 'groceries/bakery',
  'groceries/freezers', 'groceries/fresh-meat-chicken', 'groceries/vegetables-fruits', 'groceries/noodles-soup',
  'groceries/pickles-sauces', 'groceries/dates-nuts-dried-fruits', 'groceries/baking-supplies',
  'chocolate-chips-nuts/chocolate', 'chocolate-chips-nuts/chips-popcorn', 'chocolate-chips-nuts/biscuits-maamoul',
  'consumer-and-paper-products/paper-tissues', 'consumer-and-paper-products/trash-bags-racks-baskets', 'consumer-and-paper-products/foils-wraps',
  'detergents/laundry-detergents', 'detergents/kitchen-dish', 'detergents/bathroom-cleaners', 'detergents/glass-floor-cleaners',
  'personal-care/oral-care', 'personal-care/bath-hair-care', 'personal-care/men-s-care',
  'mother-baby-care/diapers', 'mother-baby-care/milk-food',
  'electronics/kitchen-appliances', 'electronics/home-devices', 'mobiles-accessories/headphones',
  'home-outdoor-accessories/kitchen-and-dining',
];

export async function collectMaqadhe(maxPagesPerCategory = Number(process.env.MAX_PAGES ?? 3)): Promise<Item[]> {
  const items: Item[] = [];
  for (const cat of MAQADHE_CATEGORIES) {
    for (let p = 1; p <= maxPagesPerCategory; p++) {
      const html = await politeGet(`https://maqadhe.com/${cat}.html${p > 1 ? `?p=${p}` : ''}`);
      if (!html) break;
      const found = parseCategoryPage(html, cat);
      items.push(...found);
      if (!html.includes(`?p=${p + 1}`) || !found.length) break;
    }
    console.log(`maqadhe ${cat}: ${items.length} so far`);
  }
  return items;
}

// ───────────── Sheeel: deals site, read product pages linked from its sections ─────────────
// Current phase: the supermarket only (food, drinks, cleaning, personal and baby care).
const SHEEEL_SECTIONS = ['hot-deals', 'food-cupboard', 'chocolate-snacks', 'water-beverages', 'fruits-vegetables', 'frozen', 'cleaning', 'cleaning-household', 'disposable', 'personal-care', 'baby-care', 'imported-for-you'].map((s) => `supermarket/${s}.html`);

// Services and vouchers are not products: everything else is collected (all categories since 2026-12-21).
const NOT_GROCERY = /مطعم|صالون|جلسة|جلسه|وجبة|وجبه|تكفي|عيادة|عياده|فندق|منتجع|قسيمة|قسيمه|voucher/i;

/** Product pages in Sheeel's Arabic sitemap whose name fits the current phase. */
async function sheeelSitemap(): Promise<string[]> {
  const index = await politeGet('https://www.sheeel.com/media/sitemap/arabic.xml');
  if (!index) return [];
  const out: string[] = [];
  for (const [, map] of index.matchAll(/<loc>([^<]+\.xml)<\/loc>/g)) {
    const xml = await politeGet(map);
    if (!xml) continue;
    for (const m of xml.matchAll(/<url><loc>(https:\/\/www\.sheeel\.com\/ar\/[^<\/]+\.html)<\/loc>.*?<image:title>([^<]*)<\/image:title>/gs)) {
      const name = decodeEntities(m[2]);
      if (!NOT_GROCERY.test(name)) out.push(m[1]);
    }
  }
  return [...new Set(out)];
}

/** Listing URLs we already have for a store (read with the public key). */
async function knownUrls(store: string): Promise<Set<string>> {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_ANON_KEY;
  const out = new Set<string>();
  if (!url || !key) return out;
  for (let from = 0; ; from += 1000) {
    const r = await fetch(`${url}/rest/v1/listings?select=url&store_id=eq.${store}`, { headers: { apikey: key, Range: `${from}-${from + 999}` } });
    if (!r.ok) return out;
    const page = (await r.json()) as { url: string }[];
    page.forEach((p) => out.add(p.url));
    if (page.length < 1000) return out;
  }
}

export async function collectSheeel(maxProducts = Number(process.env.MAX_PRODUCTS ?? 150)): Promise<Item[]> {
  const urls = new Set<string>();
  const pages = Number(process.env.MAX_PAGES ?? 3);
  for (const sec of SHEEEL_SECTIONS) {
    for (let p = 1; p <= pages; p++) {
      const html = await politeGet(`https://www.sheeel.com/ar/${sec}${p > 1 ? `?p=${p}` : ''}`);
      if (!html) break;
      const before = urls.size;
      // Product pages sit at the top level (/ar/<name>.html); categories have a folder.
      for (const m of html.matchAll(/href="(https:\/\/www\.sheeel\.com\/ar\/[a-z0-9-]+\.html)"/g)) urls.add(m[1]);
      if (urls.size === before) break;
    }
  }
  for (const u of [...urls]) if (/\/ar\/(supermarket|electronics|perfumes-beauty|home|clearance|coupons)\.html$/.test(u)) urls.delete(u);
  // The products the site shows are read again first, longest unread first, so no price gets old. Pages never
  // saved used to take the whole budget every run, and most shown prices stayed 3 days old (2026-12-25).
  const known = await knownUrls('sheeel');
  const shown = (await shownListings('sheeel')) ?? [];
  const fromMap = (await sheeelSitemap()).filter((u) => !urls.has(u));
  const fresh = [...[...urls].filter((u) => !known.has(u)), ...fromMap.filter((u) => !known.has(u)).sort(() => Math.random() - 0.5)];
  console.log(`sheeel: ${shown.length} shown, ${urls.size} from sections, sitemap ${fromMap.length} in scope (${fresh.length} never saved)`);
  const byUrl = new Map(shown.map((s) => [s.url, s]));
  const queue = readingQueue(shown, fresh, maxProducts);
  const items: Item[] = [];
  for (const url of queue) {
    const html = await politeGet(url);
    const old = byUrl.get(url);
    // The page is gone: the store no longer sells it.
    const it = html ? parseProductPage(html, url) : old && [404, 410].includes(lastGetStatus()) ? soldOut(old) : null;
    if (it) items.push(it);
  }
  console.log(`sheeel: ${items.length} products`);
  return items;
}
