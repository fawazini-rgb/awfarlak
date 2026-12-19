// D4D Online (d4donline.com): a public flyer site whose robots.txt allows everything.
// Each flyer page lists its products; each product page carries schema.org JSON-LD with
// the store, price (KWD) and the date the offer ends.
import { aiEnabled } from './ai.ts';
import { decodeEntities, makeItem, mapCategory, politeGet, type Item } from './lib.ts';

/** D4D company slug → our store id, Arabic name, kind. */
export const D4D_STORES: Record<string, { id: string; nameAr: string; nameEn: string; kind: string; website?: string }> = {
  'the-sultan-center-232': { id: 'sultan', nameAr: 'مركز سلطان', nameEn: 'The Sultan Center', kind: 'supermarket' },
  'lulu-hypermarket-147': { id: 'lulu', nameAr: 'لولو', nameEn: 'Lulu Hypermarket', kind: 'hyper', website: 'https://gcc.luluhypermarket.com/en-kw' },
  'ramez-242': { id: 'ramez', nameAr: 'أسواق رامز', nameEn: 'Ramez', kind: 'hyper', website: 'https://ramezshopping.com' },
  'grand-hyper-172': { id: 'grand', nameAr: 'قراند هايبر', nameEn: 'Grand Hyper', kind: 'hyper' },
  'hypermax-149': { id: 'hypermax', nameAr: 'هايبر ماكس', nameEn: 'Hypermax', kind: 'hyper' },
  'oncost-167': { id: 'oncost', nameAr: 'أون كوست', nameEn: 'Oncost', kind: 'hyper' },
  'city-hypermarket-3633': { id: 'cityhyper', nameAr: 'سيتي هايبرماركت', nameEn: 'City Hypermarket', kind: 'hyper' },
  // Electronics stores (x-cite-166, best-al-yousifi-184) wait for a later phase.
  'gulfmart-152': { id: 'gulfmart', nameAr: 'قلف مارت', nameEn: 'Gulfmart', kind: 'hyper' },
  'mango-hypermarket-738': { id: 'mango', nameAr: 'مانجو هايبر', nameEn: 'Mango Hypermarket', kind: 'hyper' },
  'grand-costo-1144': { id: 'grandcosto', nameAr: 'قراند كوستو', nameEn: 'Grand Costo', kind: 'hyper' },
  'mark-save-3063': { id: 'marksave', nameAr: 'مارك آند سيف', nameEn: 'Mark & Save', kind: 'hyper' },
  'metro-hypermarket-4128': { id: 'metro', nameAr: 'مترو هايبرماركت', nameEn: 'Metro Hypermarket', kind: 'hyper' },
  'monoprix-3214': { id: 'monoprix', nameAr: 'مونوبري', nameEn: 'Monoprix', kind: 'supermarket' },
  '123-supermarket-4077': { id: 'super123', nameAr: '١٢٣ سوبرماركت', nameEn: '123 Supermarket', kind: 'supermarket' },
};

const BASE = 'https://d4donline.com/en/kuwait';
// Jahra first (the default area), then the rest of Kuwait.
export const D4D_AREAS = (process.env.D4D_AREAS ?? 'jahra,kuwait-city,ahmadi').split(',');

export type D4DItem = Item & { store_slug: string; valid_until?: string | null; raw_text: string };

/** Flyer text is OCR'd: keep the product words, drop "save 24 %", prices and store names. */
export function cleanName(raw: string, storeEn: string): { name: string; prices: number[] } {
  const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean);
  let text = lines[0] ?? raw;
  const prices = [...text.matchAll(/(\d+\.\d{3}|\d+)\s*(?:kd|k\.d|د\.ك|دينار)/gi)].map((m) => Number(m[1]));
  text = text
    .replace(/save\s*\d+\s*%/gi, ' ')
    .replace(/(\d+\.\d{3}|\d+)\s*(?:kd|k\.d|د\.ك|دينار|fils|فلس)/gi, ' ')
    .replace(new RegExp(storeEn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // Prefer the Arabic phrase that names the product: it must have 2+ real words; one with a size wins.
  const words = (r: string) => (r.match(/[\u0600-\u06FF]{3,}/g) ?? []).filter((w) => !/^(لتر|كجم|كيلو|للكيلو|حبة|حبات|غرام)$/.test(w)).length;
  const arabicRuns = (text.match(/[\u0600-\u06FF][\u0600-\u06FF0-9٠-٩\s.×x%-]{6,}/g) ?? []).map((r) => r.trim()).filter((r) => words(r) >= 2);
  const withSize = arabicRuns.filter((r) => /(مل|لتر|غ|غم|جم|كجم|كيلو|حبة|حبات)/.test(r));
  const pick = (withSize.length ? withSize : arabicRuns).sort((a, b) => b.length - a.length)[0];
  const english = text.match(/[a-z][a-z0-9 .%-]*\d+\s*(ml|l|g|kg|pcs)\b[^\u0600-\u06FF]*/i)?.[0];
  const perKilo = /للكيلو|per\s*kg/i.test(text) && !/كيلو|kg/i.test(pick ?? '') ? ' للكيلو' : '';
  const name = pick ? decodeEntities(pick + (english && !/\d/.test(pick) ? ' ' + english : '') + perKilo).slice(0, 160) : '';
  return { name, prices };
}

async function productIdsFromFlyer(url: string): Promise<string[]> {
  const html = await politeGet(url);
  if (!html) return [];
  const urls = new Set<string>();
  for (const m of html.matchAll(/data-coords-json=(?:'([^']+)'|"([^"]+)")/g)) {
    try {
      const raw = (m[1] ?? m[2]).replace(/&quot;/g, '"').replace(/&amp;/g, '&');
      for (const p of JSON.parse(raw)) if (p.url) urls.add(p.url);
    } catch {
      /* skip malformed block */
    }
  }
  return [...urls];
}

export function parseProduct(html: string, url: string, slug: string): D4DItem | null {
  const block = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)?.[1];
  if (!block) return null;
  let data: any;
  try {
    data = JSON.parse(block);
  } catch {
    return null;
  }
  const p = (Array.isArray(data) ? data : [data]).find((x) => x['@type'] === 'Product');
  const price = Number(p?.offers?.price);
  if (!p || !(price > 0)) return null;
  const store = D4D_STORES[slug];
  const { name, prices } = cleanName(String(p.name ?? ''), store?.nameEn ?? '');
  // No readable name: Claude may still read it from the raw text (see ai.ts).
  if (!name && !aiEnabled()) return null;
  const old = prices.filter((x) => x > price).sort((a, b) => b - a)[0];
  const crumb = html.match(/"position":1,"name":"([^"]+)"/)?.[1] ?? '';
  const item = makeItem({
    name,
    url,
    price,
    old_price: old ?? null,
    image: p.image ?? null,
    in_stock: !/OutOfStock/i.test(p.offers?.availability ?? ''),
    external_id: url.match(/\/(\d+)\/[^/]*$/)?.[1] ?? null,
    category: mapCategory(crumb + ' ' + name),
  });
  return { ...item, store_slug: slug, valid_until: p.offers?.priceValidUntil ?? null, raw_text: String(p.name ?? '') };
}

/** All current flyers for the areas, grouped by our store id. Skips product ids in `seen`. */
export async function collectD4D(seen: Set<string> = new Set(), maxProducts = Number(process.env.D4D_MAX ?? 1500)): Promise<Record<string, D4DItem[]>> {
  const out: Record<string, D4DItem[]> = {};
  let fetched = 0;
  for (const area of D4D_AREAS) {
    const list = await politeGet(`${BASE}/${area}/offers`);
    if (!list) continue;
    const flyers = [...new Set([...list.matchAll(new RegExp(`${BASE}/${area}/offers/([a-z0-9-]+-\\d+)/(\\d+)/[a-z0-9-]+`, 'g'))].map((m) => m[0]))];
    console.log(`d4d ${area}: ${flyers.length} flyers`);
    for (const flyer of flyers) {
      const slug = flyer.match(/offers\/([a-z0-9-]+-\d+)\//)![1];
      const store = D4D_STORES[slug];
      if (!store) continue;
      for (const purl of await productIdsFromFlyer(flyer)) {
        const id = purl.match(/\/(\d+)\/[^/]*$/)?.[1];
        if (!id || seen.has(id) || fetched >= maxProducts) continue;
        seen.add(id);
        fetched++;
        const html = await politeGet(purl);
        const item = html && parseProduct(html, purl, slug);
        if (item) (out[store.id] ??= []).push(item);
      }
      console.log(`d4d ${slug}: ${out[store.id]?.length ?? 0} items`);
    }
  }
  return out;
}
