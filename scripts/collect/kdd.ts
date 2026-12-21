// KDD, Kuwaiti Danish Dairy (eshop.kddc.com), added at Fawaz's request on 2026-12-22.
// An OpenCart shop with no robots.txt (politeGet still checks it on every request). Category pages list the
// products; each product page names the pack actually sold ("كرتون - 30 حبة"), which the card leaves out,
// so every product page is read: a 30-piece carton must never be shown at a single piece's size.
import { decodeEntities, makeItem, mapCategory, politeGet, type Item } from './lib.ts';

const ORIGIN = 'https://eshop.kddc.com';
const CATEGORIES = ['الألبان', 'العصائر', 'الآيس-كريم', 'منتجات-الطهي', 'جود-فور-مي'];

type Card = { id: string; name: string; url: string; image: string | null; category: string };

/** Product cards on one category page. */
export function parseKddCategory(html: string, category: string): Card[] {
  const out: Card[] = [];
  for (const card of html.split('class="product-thumb').slice(1)) {
    const link = card.match(/<h4 class="protitle"><a href="([^"]+)">([^<]+)<\/a>/);
    const id = card.match(/data-update='price-(\d+)'/)?.[1] ?? link?.[1].match(/-(\d+)(?:\?|$)/)?.[1];
    if (!link || !id) continue;
    const img = card.match(/<img src="([^"]+)"/)?.[1] ?? null;
    out.push({ id, name: decodeEntities(link[2]).trim(), url: link[1].replace(/^http:/, 'https:').replace(/\?.*$/, ''), image: img, category });
  }
  return out;
}

/** The pack and price on a product page: the selected option, e.g. "كرتون - 30 حبة (KD 2.850)". */
export function parseKddProduct(html: string): { pack: string; count: number; price: number; inStock: boolean } | null {
  const opt = html.match(/<option value="\d+"(?: selected)?>\s*([^<(]+?)\s*\(KD ([0-9.]+)\)/);
  const price = opt ? Number(opt[2]) : Number(html.match(/class="price">KD ([0-9.]+)/)?.[1] ?? NaN);
  if (!Number.isFinite(price) || price <= 0) return null;
  const pack = opt?.[1].trim() ?? '';
  const count = Number(pack.match(/(\d+)\s*(?:حبة|حبات|قطع|قطعة|pcs|pieces)/i)?.[1] ?? 1);
  const stock = html.match(/التوفر:<\/span>\s*<span[^>]*>\s*([^<]+)/)?.[1] ?? '';
  return { pack, count, price, inStock: !/غير|نفذ|نفد|out/i.test(stock) };
}

export async function collectKdd(): Promise<Item[]> {
  const cards = new Map<string, Card>();
  for (const cat of CATEGORIES) {
    for (let page = 1; page <= 10; page++) {
      const html = await politeGet(`${ORIGIN}/ar/${encodeURIComponent(cat)}?limit=100&page=${page}`);
      if (!html) break;
      const found = parseKddCategory(html, cat.replace(/-/g, ' '));
      const before = cards.size;
      for (const c of found) if (!cards.has(c.id)) cards.set(c.id, c);
      if (found.length < 100 || cards.size === before) break;
    }
  }
  console.log(`kdd: ${cards.size} products on category pages`);
  const items: Item[] = [];
  for (const c of cards.values()) {
    const html = await politeGet(encodeURI(decodeURI(c.url)));
    const p = html && parseKddProduct(html);
    if (!p) continue;
    // KDD names carry no brand; the pack goes in the name so the size parser counts the carton.
    const brand = /^(كي دي دي|KDD)/i.test(c.name) ? '' : 'كي دي دي ';
    const pack = p.count > 1 ? ` (كرتون ${p.count} حبة)` : '';
    items.push(makeItem({
      name: `${brand}${c.name}${pack}`,
      url: c.url,
      price: p.price,
      old_price: null,
      image: c.image,
      in_stock: p.inStock,
      external_id: c.id,
      category: mapCategory(`${c.category} ${c.name}`),
    }));
  }
  console.log(`kdd: ${items.length} items with prices`);
  return items;
}

// ───────────── KD Cow (order.kdcow.com), KDD's fresh-milk brand, added at Fawaz's request 2026-12-22 ─────────────
// robots.txt allows everything; the Arabic home page carries every product as a schema.org ItemList.
export function parseKdcowList(html: string): Item[] {
  const out: Item[] = [];
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data: any;
    try { data = JSON.parse(m[1]); } catch { continue; }
    if (data?.['@type'] !== 'ItemList') continue;
    for (const el of data.itemListElement ?? []) {
      const p = el?.item;
      const price = Number(p?.offers?.price);
      if (!p?.name || !(price > 0) || (p.offers.priceCurrency && p.offers.priceCurrency !== 'KWD')) continue;
      const name = decodeEntities(String(p.name));
      out.push(makeItem({
        name: /كي دي كاو|KDCow/i.test(name) ? name : `كي دي كاو ${name}`,
        url: String(p.offers.url ?? p.url),
        price,
        old_price: null,
        image: typeof p.image === 'string' ? p.image : null,
        in_stock: !/OutOfStock|SoldOut/i.test(String(p.offers.availability ?? '')),
        external_id: String(p.url).match(/\/product\/(\d+)/)?.[1] ?? null,
        category: mapCategory(name),
      }));
    }
  }
  return out;
}

export async function collectKdcow(): Promise<Item[]> {
  const html = await politeGet('https://order.kdcow.com/ar');
  const items = html ? parseKdcowList(html) : [];
  console.log(`kdcow: ${items.length} products`);
  return items;
}
