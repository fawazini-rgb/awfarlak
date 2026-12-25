// Shopify stores publish their public catalogue at /products.json (robots.txt checked by politeGet).
// Makani Foods (makanifoods.com), added at Fawaz's request on 2026-12-20.
import { decodeEntities, makeItem, mapCategory, politeGet, type Item } from './lib.ts';

type Variant = { id: number; title: string; price: string; compare_at_price: string | null; available?: boolean };
type Product = { id: number; title: string; handle: string; product_type?: string; tags?: string[] | string; vendor?: string; images?: { src: string }[]; variants: Variant[] };

const hasArabic = (s: string) => /[\u0600-\u06FF]/.test(s);

/** Every variant id each store's catalogue lists now, only when the catalogue was read to its last page. */
export const fullFeedIds = new Map<string, Set<string>>();
/** Shopify serves no page past 25,000 products. */
const LAST_PAGE = 100;

async function allProducts(base: string, maxPages: number): Promise<{ list: Product[]; complete: boolean }> {
  const out: Product[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const body = await politeGet(`${base}/products.json?limit=250&page=${page}`);
    if (!body) break;
    let list: Product[] | undefined;
    try { list = JSON.parse(body).products; } catch { break; }
    if (!Array.isArray(list)) break;
    if (!list.length) return { list: out, complete: page > 1 };
    out.push(...list);
  }
  return { list: out, complete: false };
}

/** One item per product: the single-piece variant (cartons are skipped for now). */
export async function collectShopify(origin: string, idPrefix: string, maxPages = Number(process.env.SHOPIFY_MAX_PAGES ?? 40)): Promise<Item[]> {
  // Read to the end, so products the store took down can be told apart; only the first maxPages are sent.
  const feed = await allProducts(origin, LAST_PAGE);
  if (feed.complete) fullFeedIds.set(idPrefix, new Set(feed.list.flatMap((p) => p.variants.map((v) => `${idPrefix}:${v.id}`))));
  const en = feed.list.slice(0, maxPages * 250);
  // Arabic titles where the store has translated them.
  const ar = new Map<number, string>();
  try {
    for (const p of (await allProducts(`${origin}/ar`, maxPages)).list) if (hasArabic(p.title)) ar.set(p.id, p.title);
  } catch (e) {
    console.log(`${idPrefix}: no Arabic catalogue (${(e as Error).message})`);
  }
  const items: Item[] = [];
  for (const p of en) {
    const v = p.variants.find((x) => !/carton|كرتون/i.test(x.title)) ?? (p.variants.length === 1 ? p.variants[0] : undefined);
    if (!v) continue;
    const price = Number(v.price);
    if (!(price > 0)) continue;
    const was = v.compare_at_price ? Number(v.compare_at_price) : null;
    const title = decodeEntities(ar.get(p.id) ?? p.title);
    // The brand comes first in every name: without it, "حليب كامل الدسم" would be joined to another brand's milk.
    const vendor = decodeEntities(p.vendor ?? '').trim();
    const name = vendor && !title.toLowerCase().includes(vendor.toLowerCase()) ? `${vendor} ${title}` : title;
    const tags = Array.isArray(p.tags) ? p.tags.join(' ') : p.tags ?? '';
    items.push(makeItem({
      name,
      // Arabic page only when the store has one; otherwise the buy link would land on a missing page.
      url: `${origin}${ar.size ? '/ar' : ''}/products/${p.handle}`,
      price,
      old_price: was && was > price ? was : null,
      category: mapCategory(`${p.product_type ?? ''} ${tags} ${p.title}`),
      image: p.images?.[0]?.src ?? null,
      in_stock: v.available !== false,
      external_id: `${idPrefix}:${v.id}`,
    }));
  }
  console.log(`${idPrefix}: ${en.length} products, ${ar.size} with Arabic names, ${items.length} items`);
  return items;
}

export const collectMakani = () => collectShopify('https://makanifoods.com', 'makani');
// Blink (blink.com.kw): electronics and gaming, Shopify; added under the all-categories rule (Fawaz 2026-12-21).
export const collectBlink = () => collectShopify('https://www.blink.com.kw', 'blink');
// Level Up (level-up.gg): Kuwaiti gaming store, Shopify; added at Fawaz's request 2026-12-21.
export const collectLevelUp = () => collectShopify('https://level-up.gg', 'levelup');
// Phone shops, added at Fawaz's request 2026-12-21 (robots.txt allows; Shopify catalogues).
export const collectMobile2000 = () => collectShopify('https://mobile2000.com', 'mobile2000');
export const collectTelefonati = () => collectShopify('https://www.telefonati.com', 'telefonati');
export const collectAstore = () => collectShopify('https://astorekw.com', 'astore');
