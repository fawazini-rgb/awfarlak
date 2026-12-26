import { OFFERS, PRODUCTS } from './sample-data';
import { DIALECT, expandQuery, matches, normalize, searchRank, searchWords, startsWordRe } from './search';
import { stripSlogan } from './filters';
import { ACTIVE_DEPARTMENTS, CONSUMER_GPT, consumerOk, DEVICE_WORLD_IDS, DEVICE_WORLD_LIST, inDeviceWorld, NOT_CONSUMER_NAME, isService, isShown, foodGuard, groupKey, groupsFilter, groupsOr, inGroup, isFood, strictlyInScope, type Department, type Group, type World } from './taxonomy';
import { wordStartMatch } from './filters';
import { fromSnapshot } from './snapshot';
import { supabase } from './supabase';
import type { Offer, Product, Store } from './types';

export const usingSampleData = !supabase;

type DbProduct = { id: number; gtin: string | null; model_no: string | null; name_ar: string; name_en: string | null; category: string; unit: Product['unit']; freshness_class: Product['freshnessClass']; tags?: string[] | null; gpt_path?: number[] | null; match_key?: string | null };
const toProduct = (r: DbProduct): Product => ({
  id: r.id, gtin: r.gtin, modelNo: r.model_no, nameAr: stripSlogan(r.name_ar), nameEn: r.name_en,
  category: r.category, unit: r.unit, freshnessClass: r.freshness_class, tags: r.tags ?? undefined, gptPath: r.gpt_path ?? undefined, matchKey: r.match_key ?? undefined,
});

let dialect: Record<string, string> = DIALECT;
let dialectLoaded = false;
/** Approved dialect words from the database, on top of the built-in starter list. */
async function loadDialect() {
  if (!supabase || dialectLoaded) return dialect;
  const { data } = await supabase.from('dialect_terms').select('term,canonical');
  if (data) {
    dialect = { ...DIALECT, ...Object.fromEntries(data.map((d) => [d.term, d.canonical])) };
    dialectLoaded = true;
  }
  return dialect;
}

export type SearchRow = Product & {
  bestUnitPrice?: number | null;
  storeCount?: number;
  imageUrl?: string | null;
  /** Biggest real discount (%) on this product right now, in any store, and that offer's prices. */
  discountPct?: number;
  discountPrice?: number;
  discountWas?: number;
  discountStore?: string;
  /** Search results: size key for filters ("…|1.8Lx2") and the stores that sell it. */
  matchKey?: string | null;
  stores?: string[];
  /** Set on a store's own page: that store's current price for this product. */
  atStore?: { store: string; price: number; was: number | null; inStock: boolean };
  /** Set on "hot deals": the discounted listing behind this card. */
  deal?: { price: number; wasPrice: number; pct: number; store: string; observedAt: string };
  /** Cheapest current price of one item, its store, and how much cheaper it is than the dearest store (%). */
  minPrice?: number;
  cheapestStore?: string;
  savingPct?: number;
};

type CompareRow = { product_id: number; store_count: number; min_unit: number; min_price?: number; cheapest_store?: string; saving_pct?: number; best_unit_price?: number };
type CardRow = CompareRow & { stores: string[] | null; deal_store: string | null; deal_price: number | null; deal_was: number | null; deal_pct: number | null; deal_at: string | null };
let cardsReady = true;
let compareView: 'product_compare_fast' | 'product_compare' | 'product_best' = 'product_compare_fast';

/** Adds current prices to products. Uses the ready copy product_compare_fast (0025), then product_compare (0007), then product_best. */
/** A weight in kilograms or grams is part of the product's key ("|0.5kgx1"). */
export const hasKg = (matchKey?: string | null) => /\|[\d.]+kgx\d+$/.test(matchKey ?? '');
/** A discount is shown only when no store sells the product for less: a card at 0.250 "before 0.450" in a list sorted
 * by a cheaper store's 0.120 looked out of order and hid the real cheapest price (audit 2026-12-24). */
const bestDeal = (price: number, min?: number | string | null) => min == null || price <= Number(min) + 0.0005;
async function withPrices<T extends SearchRow>(all: T[], prefetched?: CardRow[]): Promise<T[]> {
  // Accessories and secondary goods (Fawaz 2026-12-21) and services: never shown, wherever the list comes from.
  // Fawaz 2026-12-22 (rule): every fruit and vegetable shows its weight in kilograms; one without a stated weight
  // (a carton, a bag, "1 piece") is not shown at all.
  const rows = all.filter((r) => isShown(r.tags, r.gptPath) && !isService(r.nameAr) && (!r.gptPath?.includes(430) || hasKg(r.matchKey)));
  if (!supabase || !rows.length) return rows;
  const ids = rows.map((r) => r.id);
  // One call: prices, stores and the best real discount, ready per product (0028, rebuilt after each collection).
  if (cardsReady) {
    const fast = prefetched ? { data: prefetched, error: null } : await supabase.from('product_cards_fast').select('*').in('product_id', ids);
    if (!fast.error) {
      const by = new Map(((fast.data ?? []) as CardRow[]).map((b) => [b.product_id, b]));
      return rows.map((r) => {
        const b = by.get(r.id);
        if (!b) return r;
        return {
          ...r,
          stores: b.stores ?? [],
          ...(b.deal_pct != null && bestDeal(Number(b.deal_price), b.min_price) ? { discountPct: b.deal_pct, discountPrice: Number(b.deal_price), discountWas: Number(b.deal_was), discountStore: b.deal_store! } : {}),
          ...(b.store_count != null ? {
            bestUnitPrice: Number(b.min_unit),
            storeCount: b.store_count,
            minPrice: b.min_price != null ? Number(b.min_price) : undefined,
            cheapestStore: b.cheapest_store ?? undefined,
            savingPct: b.saving_pct != null ? Number(b.saving_pct) : undefined,
          } : {}),
        };
      });
    }
    cardsReady = false; // not created or not filled yet: the slower path below
  }
  const view = compareView;
  let res = await supabase.from(view).select('*').in('product_id', ids);
  if (res.error && view === 'product_compare_fast') {
    compareView = 'product_compare';
    res = await supabase.from('product_compare').select('*').in('product_id', ids);
  }
  if (res.error && compareView === 'product_compare') {
    compareView = 'product_best';
    res = await supabase.from('product_best').select('*').in('product_id', ids);
  }
  const by = new Map(((res.data ?? []) as CompareRow[]).map((b) => [b.product_id, b]));
  const { out: disc, stores } = await discounts(ids);
  return rows.map((r) => {
    const b = by.get(r.id);
    const d = disc.get(r.id);
    const extra = { ...(d && bestDeal(d.price, b?.min_price) ? { discountPct: d.pct, discountPrice: d.price, discountWas: d.was, discountStore: d.store } : {}), stores: stores.get(r.id) ?? [] };
    if (!b) return { ...r, ...extra };
    return {
      ...r,
      ...extra,
      bestUnitPrice: Number(b.min_unit ?? b.best_unit_price),
      storeCount: b.store_count,
      minPrice: b.min_price != null ? Number(b.min_price) : undefined,
      cheapestStore: b.cheapest_store,
      savingPct: b.saving_pct != null ? Number(b.saving_pct) : undefined,
    };
  });
}

/** Real discounts (5-85%) per product, from each listing's latest price; fake deals (not below the 30-day average) left out. */
async function discounts(productIds: number[]): Promise<{ out: Map<number, { pct: number; price: number; was: number; store: string }>; stores: Map<number, string[]> }> {
  const out = new Map<number, { pct: number; price: number; was: number; store: string }>();
  const stores = new Map<number, string[]>();
  if (!supabase || !productIds.length) return { out, stores };
  const since = new Date(Date.now() - 14 * 86_400_000).toISOString();
  const { data: ls } = await supabase.from('listings').select('id,product_id,store_id').in('product_id', productIds);
  const lid = new Map((ls ?? []).map((l) => [l.id, l.product_id as number]));
  const lstore = new Map((ls ?? []).map((l) => [l.id, l.store_id as string]));
  for (const l of ls ?? []) {
    const a = stores.get(l.product_id as number) ?? [];
    if (!a.includes(l.store_id)) a.push(l.store_id);
    stores.set(l.product_id as number, a);
  }
  if (!lid.size) return { out, stores };
  const ids = [...lid.keys()];
  const [{ data: ps }, { data: avgs }] = await Promise.all([
    supabase.from('latest_prices').select('listing_id,price,was_price,in_stock').in('listing_id', ids).not('was_price', 'is', null).eq('shareholder_only', false).gte('observed_at', since),
    supabase.from('listing_avg30').select('listing_id,avg_price,n').in('listing_id', ids),
  ]);
  const avg = new Map((avgs ?? []).map((a) => [a.listing_id, a]));
  for (const p of ps ?? []) {
    const price = Number(p.price), was = Number(p.was_price);
    const pct = Math.round((1 - price / was) * 100);
    if (p.in_stock === false || pct < 5 || pct > 85) continue;
    const a = avg.get(p.listing_id);
    if (a && a.n >= 2 && price >= Number(a.avg_price) * 0.995) continue;
    const pid = lid.get(p.listing_id)!;
    if ((out.get(pid)?.pct ?? 0) < pct) out.set(pid, { pct, price, was, store: lstore.get(p.listing_id) ?? '' });
  }
  return { out, stores };
}

/** Fawaz's order everywhere: discounted products first (biggest discount first), then the cheapest. */
export function dealsFirst<T extends SearchRow>(rows: T[]): T[] {
  const cheap = (r: SearchRow) => (r.unit === 'L' ? r.minPrice : r.bestUnitPrice ?? r.minPrice) ?? Infinity;
  return [...rows].sort((a, b) => (b.discountPct ?? 0) - (a.discountPct ?? 0) || cheap(a) - cheap(b));
}

/** Products cheaper in one store than another by the widest margin. Empty before 0007 is applied. */
/** Products by id (favourites), in the order given, with prices. */
export async function productsByIds(ids: number[]): Promise<SearchRow[]> {
  if (!supabase || !ids.length) return [];
  const { data, error } = await supabase.from('products').select(`${PRODUCT_COLS},image_url`).in('id', ids.slice(0, 200));
  if (error) throw error;
  const order = new Map(ids.map((id, i) => [id, i]));
  const rows: SearchRow[] = ((data ?? []) as (DbProduct & { image_url: string | null })[])
    .map((r) => ({ ...toProduct(r), imageUrl: r.image_url }))
    .sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  return withPrices(rows);
}

export async function biggestSavings(limit = 20): Promise<SearchRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from(cardsReady ? 'product_cards_fast' : compareView === 'product_best' ? 'product_compare' : compareView).select('product_id').gte('store_count', 2).lte('saving_pct', 67).order('saving_pct', { ascending: false }).limit(limit);
  if (error || !data?.length) return [];
  const { data: ps } = await supabase.from('products').select(`${PRODUCT_COLS},image_url`).in('id', data.map((d) => d.product_id));
  const order = new Map(data.map((d, i) => [d.product_id, i]));
  const rows: SearchRow[] = ((ps ?? []) as (DbProduct & { image_url: string | null })[])
    .filter((r) => strictlyInScope(r.name_ar) && consumerOk(r.gpt_path, r.name_ar))
    .map((r) => ({ ...toProduct(r), imageUrl: r.image_url }))
    .sort((a, b) => order.get(a.id)! - order.get(b.id)!)
    .slice(0, limit);
  return withPrices(rows);
}

const PRODUCT_COLS = 'id,gtin,model_no,name_ar,name_en,category,unit,freshness_class,tags,gpt_path,match_key';

export async function searchProducts(q: string, category?: string): Promise<SearchRow[]> {
  if (!supabase) {
    return PRODUCTS.filter((p) => (!category || p.category === category) && matches(p, q));
  }
  const dict = await loadDialect();
  const words = expandQuery(q, dict);
  const wanted = searchWords(q, dict);
  // What is in stock now, best match first. The older way below took 300 products in no order: "عيش" opened on
  // Arzco olive oil and "روب" on robot vacuums (check of 2026-12-26). It still answers typos.
  if (!category && wanted.length) {
    const read = (ascending: boolean) => {
      let fast = supabase!.from('store_cards_fast').select('product_id,search_norm,gpt_path');
      for (const alts of wanted) fast = fast.filter('search_norm', 'imatch', startsWordRe(alts));
      return fast.order('price', { ascending }).limit(1000);
    };
    let { data: hits } = await read(true);
    // "ايفون" has over 1,000 cases and cables under the price of a phone: the dear end is read too.
    if (hits?.length === 1000) hits = [...hits, ...((await read(false)).data ?? [])];
    const phones = wanted.some((a) => a.some((w) => /^(ايفون|iphone|جالكسي|galaxy)$/.test(w)));
    const rank = new Map<number, number>();
    for (const h of (hits ?? []) as { product_id: number; search_norm: string; gpt_path: number[] | null }[])
      if (!rank.has(h.product_id)) rank.set(h.product_id, searchRank(h.search_norm, wanted, inDeviceWorld(h.gpt_path)) - (phones && h.gpt_path?.includes(267) ? 2 : 0)); // 267: mobile phones
    const ids = [...rank.keys()].sort((a, b) => rank.get(a)! - rank.get(b)!).slice(0, 200);
    if (ids.length) {
      // Names and prices side by side: one wait less (fixed rule 4).
      const [{ data: ps }, cards] = await Promise.all([
        supabase.from('products').select(`${PRODUCT_COLS},image_url`).in('id', ids),
        supabase.from('product_cards_fast').select('*').in('product_id', ids),
      ]);
      const found: SearchRow[] = ((ps ?? []) as (DbProduct & { image_url: string | null })[]).map((r) => ({ ...toProduct(r), imageUrl: r.image_url }));
      const sorted = dealsFirst((await withPrices(found, cards.error ? undefined : (cards.data as CardRow[]))).filter((r) => r.minPrice != null));
      if (sorted.length) return sorted.sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
    }
  }
  const run = async (col: 'search_norm' | 'search_text') => {
    let query = supabase!.from('products').select(`${PRODUCT_COLS},image_url`).limit(300);
    if (category) query = query.eq('category', category);
    for (const w of words) query = query.ilike(col, `%${w}%`);
    return query;
  };
  let { data, error } = await run('search_norm');
  if (error) ({ data, error } = await run('search_text')); // before 0005_search.sql is applied
  if (error) throw error;
  type Hit = DbProduct & { image_url?: string | null; match_key?: string | null };
  let rows: SearchRow[] = (data as Hit[]).map((r) => ({ ...toProduct(r), imageUrl: r.image_url, matchKey: r.match_key }));
  // "تايد" should not find "بيبتايد": keep names where each word starts a word, when that leaves anything.
  const strict = rows.filter((r) => wordStartMatch(`${r.nameAr} ${r.nameEn ?? ''}`, words));
  if (strict.length) rows = strict;
  rows = rows.slice(0, 200);
  // Nothing found: allow one typo by searching the first letters, then filter on the client.
  if (!rows.length && words.some((w) => w.length > 3)) {
    let query = supabase.from('products').select(`${PRODUCT_COLS},image_url`).limit(200);
    for (const w of words) query = query.ilike('search_text', `%${w.slice(0, 3)}%`);
    const res = await query;
    rows = ((res.data ?? []) as (DbProduct & { image_url?: string | null })[]).map((r) => ({ ...toProduct(r), imageUrl: r.image_url })).filter((p) => matches(p, q, dict));
  }
  return dealsFirst(await withPrices(rows));
}

export async function getCategories(): Promise<string[]> {
  if (!supabase) return [...new Set(PRODUCTS.map((p) => p.category))];
  const { data } = await supabase.from('products').select('category').limit(1000);
  const counts = new Map<string, number>();
  for (const r of data ?? []) counts.set(r.category, (counts.get(r.category) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
}

/** On the live site, one cached call (api/product.ts) brings everything a product page needs; null elsewhere or on failure. */
type PageBundle = { product: any; listings: any[]; prices: any[]; avgs: any[]; rating: any };
const bundles = new Map<number, Promise<PageBundle | null>>();
function pageBundle(id: number): Promise<PageBundle | null> {
  if (typeof window === 'undefined' || !/(^|\.)awfrlkom\.com$/.test(window.location.hostname)) return Promise.resolve(null);
  let p = bundles.get(id);
  if (!p) {
    // Opened from a price-drop notification (?at=<time>): the CDN's copy may still hold the price before the drop.
    const at = new URLSearchParams(window.location.search).get('at');
    p = fetch(`/api/product?id=${id}${at && /^\d+$/.test(at) ? `&at=${at}` : ''}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    bundles.set(id, p);
    setTimeout(() => bundles.delete(id), 60_000);
  }
  return p;
}

export async function getProduct(id: number): Promise<(Product & { imageUrl?: string | null }) | null> {
  if (!supabase) return PRODUCTS.find((p) => p.id === id) ?? null;
  const b = await pageBundle(id);
  if (b) return b.product ? { ...toProduct(b.product as DbProduct), imageUrl: b.product.image_url } : null;
  const { data, error } = await supabase.from('products').select('id,gtin,model_no,name_ar,name_en,category,unit,freshness_class,image_url,gpt_path').eq('id', id).maybeSingle();
  if (error) throw error;
  return data ? { ...toProduct(data as DbProduct), imageUrl: (data as { image_url?: string | null }).image_url } : null;
}

export async function getOffers(productId: number): Promise<Offer[]> {
  if (!supabase) return OFFERS[productId] ?? [];
  const b = await pageBundle(productId);
  let listings: any[] | null, prices: any[] | null, avgs: any[] | null, rating: any;
  if (b) ({ listings, prices, avgs, rating } = b);
  else {
    const res = await supabase
      .from('listings')
      .select('*,store:stores(id,name_ar,kind,area,delivery_fee,min_order,website,is_coop)')
      .eq('product_id', productId);
    if (res.error) throw res.error;
    listings = res.data;
    const ids = (listings ?? []).map((l) => l.id);
    if (!ids.length) return [];
    [{ data: prices }, { data: avgs }, { data: rating }] = await Promise.all([
      supabase.from('latest_prices').select('*').in('listing_id', ids),
      supabase.from('listing_avg30').select('*').in('listing_id', ids),
      supabase.from('product_rating_summary').select('*').eq('product_id', productId).maybeSingle(),
    ]);
  }
  if (!listings?.length) return [];
  const out: Offer[] = [];
  for (const l of listings as any[]) {
    const regular = prices?.find((p) => p.listing_id === l.id && !p.shareholder_only);
    const share = prices?.find((p) => p.listing_id === l.id && p.shareholder_only);
    if (!regular) continue;
    const st = l.store;
    const store: Store = { id: st.id, nameAr: st.name_ar, kind: st.kind, area: st.area, deliveryFee: Number(st.delivery_fee), minOrder: st.min_order, website: st.website, isCoop: st.is_coop };
    out.push({
      listingId: l.id, store, url: l.url ?? st.website, qty: Number(l.qty), packCount: l.pack_count,
      price: Number(regular.price), wasPrice: regular.was_price, deal: regular.deal, inStock: regular.in_stock,
      source: regular.source, observedAt: regular.observed_at, verified: regular.verified,
      shareholderPrice: share ? Number(share.price) : null,
      // One observation says nothing about the usual price, so only judge a deal with some history.
      avg30: (() => { const a = avgs?.find((x) => x.listing_id === l.id); return a && a.n >= 2 ? Number(a.avg_price) : null; })(),
      rating: rating?.avg_stars ?? null, ratingCount: rating?.n ?? 0,
      validFrom: l.valid_from ?? null, validUntil: l.valid_until ?? regular.valid_until ?? null, postedOn: l.posted_on ?? null,
    });
  }
  return out;
}

/** Store offers for many products at once (the shopping basket), in 4 calls instead of 4 per product. */
export async function getOffersMany(productIds: number[]): Promise<Map<number, Offer[]>> {
  const out = new Map<number, Offer[]>();
  if (!productIds.length) return out;
  if (!supabase) {
    for (const id of productIds) out.set(id, OFFERS[id] ?? []);
    return out;
  }
  const { data: listings, error } = await supabase
    .from('listings')
    .select('*,store:stores(id,name_ar,kind,area,delivery_fee,min_order,website,is_coop)')
    .in('product_id', productIds.slice(0, 200));
  if (error) throw error;
  const ids = (listings ?? []).map((l) => l.id);
  if (!ids.length) return out;
  const prices: any[] = [];
  const avgs: any[] = [];
  for (let i = 0; i < ids.length; i += 300) {
    const part = ids.slice(i, i + 300);
    const [{ data: p }, { data: a }] = await Promise.all([
      supabase.from('latest_prices').select('*').in('listing_id', part),
      supabase.from('listing_avg30').select('*').in('listing_id', part),
    ]);
    prices.push(...(p ?? []));
    avgs.push(...(a ?? []));
  }
  for (const l of listings as any[]) {
    const regular = prices.find((p) => p.listing_id === l.id && !p.shareholder_only);
    const share = prices.find((p) => p.listing_id === l.id && p.shareholder_only);
    if (!regular) continue;
    const st = l.store;
    const store: Store = { id: st.id, nameAr: st.name_ar, kind: st.kind, area: st.area, deliveryFee: Number(st.delivery_fee), minOrder: st.min_order, website: st.website, isCoop: st.is_coop };
    const a = avgs.find((x) => x.listing_id === l.id);
    const list = out.get(l.product_id) ?? [];
    list.push({
      listingId: l.id, store, url: l.url ?? st.website, qty: Number(l.qty), packCount: l.pack_count,
      price: Number(regular.price), wasPrice: regular.was_price, deal: regular.deal, inStock: regular.in_stock,
      source: regular.source, observedAt: regular.observed_at, verified: regular.verified,
      shareholderPrice: share ? Number(share.price) : null,
      avg30: a && a.n >= 2 ? Number(a.avg_price) : null,
      rating: null, ratingCount: 0,
      validFrom: l.valid_from ?? null, validUntil: l.valid_until ?? regular.valid_until ?? null, postedOn: l.posted_on ?? null,
    });
    out.set(l.product_id, list);
  }
  return out;
}

/** Products by id with their image, no prices (the basket prices them itself). */
export async function productsPlain(ids: number[]): Promise<(Product & { imageUrl?: string | null })[]> {
  if (!ids.length) return [];
  if (!supabase) return PRODUCTS.filter((p) => ids.includes(p.id));
  const { data, error } = await supabase.from('products').select('id,gtin,model_no,name_ar,name_en,category,unit,freshness_class,image_url,gpt_path').in('id', ids.slice(0, 200));
  if (error) throw error;
  return ((data ?? []) as (DbProduct & { image_url?: string | null })[]).map((r) => ({ ...toProduct(r), imageUrl: r.image_url }));
}

export type Alternative = { id: number; nameAr: string; imageUrl?: string | null; price: number; storeId: string; storeName: string };

/** «بديل أرخص» (fixed feature 13): products of the same kind and the same size that cost less than `price`. */
export async function cheaperAlternatives(productId: number, price: number, limit = 3): Promise<Alternative[]> {
  if (!supabase || !(price > 0)) return [];
  const b = await pageBundle(productId);
  const me = b?.product ?? (await supabase.from('products').select('name_ar,tags,match_key').eq('id', productId).maybeSingle()).data;
  const size = (me?.match_key as string | null)?.split('|')[1];
  // A bare "1 piece" says nothing about size, so nothing can be called the same size.
  if (!me || !size || /^1pcx1$/.test(size)) return [];
  const tag = ((me.tags as string[] | null) ?? []).find((t) => t.includes('/'));
  if (!tag) return [];
  const group = ACTIVE_DEPARTMENTS.flatMap((d) => d.groups).find((g) => groupKey(g) === tag);
  const nm = (me.name_ar as string).toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  // Same finer kind too: a basmati rice is only replaced by another basmati.
  const sub = group?.subs?.find((g) => inGroup(nm, g));
  let q = supabase.from('products').select('id,name_ar,image_url').contains('tags', [tag]).like('match_key', `%|${size}`).neq('id', productId).limit(300);
  if (sub) q = q.or(groupsOr([sub]));
  const { data: cands } = await q;
  if (!cands?.length) return [];
  const { data: cmp } = await supabase.from('product_compare_fast').select('product_id,min_price,cheapest_store')
    .in('product_id', cands.map((c) => c.id)).lt('min_price', price * 0.98).order('min_price').limit(limit);
  if (!cmp?.length) return [];
  const stores = await getStores().catch(() => [] as Store[]);
  const byId = new Map(cands.map((c) => [c.id as number, c]));
  return cmp.map((r) => {
    const c = byId.get(r.product_id)!;
    return { id: r.product_id, nameAr: c.name_ar, imageUrl: c.image_url, price: Number(r.min_price), storeId: r.cheapest_store, storeName: stores.find((s) => s.id === r.cheapest_store)?.nameAr ?? r.cheapest_store };
  });
}

/**
 * The same product in its other packs (Fawaz 2026-12-23, like Makani Foods: the single piece with the carton as a
 * choice). Names differ only by a "(كرتون 12 حبة)" / "- كرتون 24 حبة" / "- 6 حبة" ending. Cheapest price each.
 */
export type PackOption = { id: number; label: string; price: number | null; current: boolean };
export async function packOptions(productId: number, nameAr: string): Promise<PackOption[]> {
  if (!supabase) return [];
  const PACK = /\s*(?:\(\s*كرتون[^)]*\)|-\s*كرتون(?:\s+\d+\s*حب[هةات]+)?|-\s*\d+\s*حب[هةات]+|-\s*عبوة متعددة)\s*$/;
  const base = nameAr.replace(PACK, '').trim();
  if (base.length < 6) return [];
  // Words matched on search_norm (trigram index); a plain prefix LIKE on name_ar read the whole table (19 s).
  const norm = (t: string) => t.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  const words = norm(base).replace(/[%_*(),.]/g, ' ').split(/\s+/).filter((w) => w.length >= 3).slice(0, 4);
  if (!words.length) return [];
  let q = supabase.from('products').select('id,name_ar');
  for (const w of words) q = q.ilike('search_norm', `%${w}%`);
  const { data } = await q.limit(40);
  const sibs = ((data ?? []) as { id: number; name_ar: string }[]).filter((p) => p.name_ar === base || p.name_ar.replace(PACK, '').trim() === base);
  if (sibs.length < 2 || !sibs.some((p) => p.id === productId)) return [];
  const { data: cards } = await supabase.from('product_cards_fast').select('product_id,min_price').in('product_id', sibs.map((p) => p.id));
  const price = new Map(((cards ?? []) as { product_id: number; min_price: number | null }[]).map((c) => [c.product_id, c.min_price != null ? Number(c.min_price) : null]));
  const count = (n: string) => Number(n.match(/(\d+)\s*حب/)?.[1] ?? (PACK.test(n) ? 2 : 1));
  return sibs
    .map((p) => {
      const n = count(p.name_ar);
      const label = n > 1 ? (/كرتون/.test(p.name_ar) ? `كرتون ${n} حبة` : `${n} حبات`) : PACK.test(p.name_ar) ? 'عبوة' : 'حبة';
      return { id: p.id, label, price: price.get(p.id) ?? null, current: p.id === productId, n };
    })
    .filter((o) => o.price != null || o.current)
    .sort((a, b) => a.n - b.n)
    .map(({ n: _n, ...o }) => o);
}

/** Buy links go through here so affiliate tags can be added later without app changes. */
export async function logOutbound(listingId: number) {
  await supabase?.from('outbound_clicks').insert({ listing_id: listingId });
}

export function getStores(): Promise<Store[]> {
  return cached('stores', 3_600_000, loadStores);
}

async function loadStores(): Promise<Store[]> {
  if (!supabase) return (await import('./sample-data')).STORES;
  const { data, error } = await supabase.from('stores').select('id,name_ar,kind,area,delivery_fee,min_order,website,is_coop').order('name_ar');
  if (error) throw error;
  return (data ?? []).map((s) => ({ id: s.id, nameAr: s.name_ar, kind: s.kind, area: s.area, deliveryFee: Number(s.delivery_fee), minOrder: s.min_order, website: s.website, isCoop: s.is_coop }));
}

export type NewPrice = {
  code: string; // barcode or model number
  nameAr: string;
  nameEn?: string;
  category: string;
  unit: Product['unit'];
  storeId: string;
  qty: number;
  packCount: number;
  price: number;
  shareholder: boolean;
};

/** Returns 'live', or 'held' when the price is far from usual and waits for a second user. */
export async function addUserPrice(p: NewPrice): Promise<'live' | 'held'> {
  if (!supabase) throw new Error('not configured');
  const { data, error } = await supabase.rpc('add_user_price', {
    p_code: p.code.trim(), p_name_ar: p.nameAr, p_name_en: p.nameEn ?? '', p_category: p.category,
    p_unit: p.unit, p_store_id: p.storeId, p_qty: p.qty, p_pack_count: p.packCount,
    p_price: p.price, p_shareholder: p.shareholder,
  });
  if (error) throw error;
  return (data?.[0]?.status ?? 'live') as 'live' | 'held';
}

export async function findByCode(code: string): Promise<Product | null> {
  const c = code.trim();
  if (!c) return null;
  if (!supabase) return (await import('./sample-data')).PRODUCTS.find((p) => p.gtin === c || p.modelNo === c) ?? null;
  const cols = 'id,gtin,model_no,name_ar,name_en,category,unit,freshness_class';
  if (!/^[0-9]{8,14}$/.test(c)) {
    const { data } = await supabase.from('products').select(cols).eq('model_no', c).limit(1);
    return data?.[0] ? toProduct(data[0] as DbProduct) : null;
  }
  // A scanner may read a UPC as 12 digits where the store wrote 13 (leading 0), or the other way round.
  const bare = c.replace(/^0+/, '');
  const variants = [...new Set([c, bare, ...[12, 13, 14].map((n) => bare.padStart(n, '0'))])];
  const { data } = await supabase.from('products').select(cols).in('gtin', variants).limit(1);
  return data?.[0] ? toProduct(data[0] as DbProduct) : null;
}

export type BrowseRow = SearchRow;

/**
 * Consumer lists: only products filed under a consumer Google category, none non-consumer, and in one of `groups`
 * when groups are given (groupsFilter: by Google category first, by words second).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function consumerOnly<Q extends { or: any; overlaps: any; not: any }>(q: Q, groups: Group[], table?: 'products'): Q {
  const pre = table ? `${table}.` : '';
  const norm = `${pre}search_norm`;
  // Ghee is filed under dairy (428): let only ghee through there, not feta or labneh kept in oil.
  if (groups.length === 1 && groups[0].id === 'oil') q = q.not(norm, 'imatch', '(جبن|لبنه|قشطه|فيتا)');
  q = groups.length ? q.or(groupsFilter(groups), table && { referencedTable: table }) : q.overlaps(`${pre}gpt_path`, CONSUMER_GPT);
  // Perfume is non-consumer (Fawaz 2026-12-22) even when Google files it under personal care.
  return q.not(`${pre}gpt_path`, 'ov', `{${DEVICE_WORLD_IDS.join(',')}}`)
    .not(norm, 'imatch', `(^| )(عطر|عطور)( |$)|perfume|parfum|eau de|${NOT_CONSUMER_NAME.replace(/كهربائي/, 'كهربائي(?!.*(تعبئه|غيار|رؤوس))')}`);
}

/**
 * Rule 15 (Fawaz 2026-12-23): a department opens on its cheapest products. `q` picks them from the ready copy of
 * in-stock items (0051), read cheapest first: the older way priced only the 2,000 oldest products of a department, so
 * the cheapest of a bigger one (snacks, pantry, care) could be missing.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function cheapestFirst(q: any, limit: number): Promise<BrowseRow[]> {
  const { data: ls } = await q.order('price').order('id').limit(limit * 4);
  const ids = [...new Set(((ls ?? []) as { product_id: number }[]).map((l) => l.product_id))].slice(0, limit * 2);
  if (!ids.length) return [];
  const { data } = await supabase!.from('products').select(`${PRODUCT_COLS},image_url`).in('id', ids);
  const rows: BrowseRow[] = ((data ?? []) as (DbProduct & { image_url: string | null })[]).map((r) => ({ ...toProduct(r), imageUrl: r.image_url }));
  return (await withPrices(rows)).filter((r) => r.minPrice != null)
    .sort((a, b) => (a.minPrice ?? Infinity) - (b.minPrice ?? Infinity)).slice(0, limit);
}

/** In-stock items of these groups in the ready copy, for the cheapest-first lists. */
function browseQuery(groups: Group[], sub?: Group, cols = 'product_id') {
  const table = supabase!.from('store_cards_fast').select(cols);
  if (groups.every((g) => g.gpt?.length)) {
    const named = groups.length === 1 ? groups[0].named : undefined;
    const q = table.overlaps('gpt_path', [...new Set(groups.flatMap((g) => g.gpt!))]);
    return named ? q.filter('search_norm', 'imatch', named) : q;
  }
  let q = consumerOnly(table, groups);
  if (sub) q = q.or(groupsOr([sub]));
  const fg = foodGuard(groups);
  return fg ? q.not('search_norm', 'imatch', fg) : q;
}

/** The next products of a department by price, after the ones already shown. `from` is the price to go on from. */
export async function browseMore(groups: Group[], sub: Group | undefined, desc: boolean, shown: BrowseRow[], from?: number): Promise<{ rows: BrowseRow[]; from?: number }> {
  if (!supabase) return { rows: [] };
  const N = 400, have = new Set(shown.map((r) => r.id));
  for (let past = false; ; past = true) {
    let q = browseQuery(groups, sub, 'product_id,price');
    if (from != null) q = desc ? (past ? q.lt('price', from) : q.lte('price', from)) : past ? q.gt('price', from) : q.gte('price', from);
    const { data, error } = await q.order('price', { ascending: !desc }).order('id').limit(N);
    if (error) throw error;
    const ls = (data ?? []) as unknown as { product_id: number; price: number }[];
    const last = ls.length < N ? undefined : Number(ls[ls.length - 1].price);
    const ids = [...new Set(ls.map((l) => l.product_id))].filter((id) => !have.has(id));
    // A full page of products already shown, all at one price: go past that price.
    if (!ids.length && last != null && !past) continue;
    if (!ids.length) return { rows: [], from: last };
    const { data: ps } = await supabase.from('products').select(`${PRODUCT_COLS},image_url`).in('id', ids);
    const rows: BrowseRow[] = ((ps ?? []) as (DbProduct & { image_url: string | null })[]).map((r) => ({ ...toProduct(r), imageUrl: r.image_url }));
    const half = Math.ceil(rows.length / 2);
    const priced = (await Promise.all([rows.slice(0, half), rows.slice(half)].map((x) => (x.length ? withPrices(x) : [])))).flat();
    return { rows: priced.filter((r) => r.minPrice != null).sort((a, b) => (desc ? b.minPrice! - a.minPrice! : a.minPrice! - b.minPrice!)), from: last };
  }
}

/** Products for one browse group (or a whole department), cheapest-known first, with pictures. */
export async function browseProducts(groups: Group[], limit = 60, sub?: Group, cheapest = false): Promise<BrowseRow[]> {
  if (!supabase) {
    return PRODUCTS.filter((p) => groups.some((g) => inGroup(normalize(`${p.nameAr} ${p.nameEn ?? ''}`), g)) && (!sub || inGroup(normalize(`${p.nameAr} ${p.nameEn ?? ''}`), sub)));
  }
  // Devices: by Google category only (words confuse "جالكسي" ice cream with Galaxy phones). No word fallback.
  if (groups.every((g) => g.gpt?.length)) {
    const ids = [...new Set(groups.flatMap((g) => g.gpt!))];
    const named = groups.length === 1 ? groups[0].named : undefined;
    if (cheapest) {
      // The non-consumer departments took 120 products in no order, most without a price now: electronics showed 4 (audit 2026-12-25).
      const q = supabase.from('store_cards_fast').select('product_id').overlaps('gpt_path', ids);
      const rows = await cheapestFirst(named ? q.filter('search_norm', 'imatch', named) : q, limit);
      if (rows.length) return rows;
    }
    const { data, error } = await supabase.from('products').select(`${PRODUCT_COLS},image_url`).overlaps('gpt_path', ids)
      .order('image_url', { ascending: true, nullsFirst: false }).limit(limit);
    if (error) throw error;
    const rows: BrowseRow[] = (data as (DbProduct & { image_url: string | null })[]).map((r) => ({ ...toProduct(r), imageUrl: r.image_url }));
    return dealsFirst(await withPrices(rows));
  }
  const fg = foodGuard(groups);
  const narrow = <Q extends { or: (f: string) => Q; not: (c: string, o: string, v: string) => Q }>(q: Q): Q => {
    if (sub) q = q.or(groupsOr([sub])); // the finer level (بسمتي inside أرز): words within the group
    return fg ? q.not('search_norm', 'imatch', fg) : q;
  };
  if (cheapest) {
    const rows = await cheapestFirst(narrow(consumerOnly(supabase.from('store_cards_fast').select('product_id'), groups)), limit);
    if (rows.length) return rows;
  }
  const { data, error } = await narrow(consumerOnly(supabase.from('products').select(`${PRODUCT_COLS},image_url`), groups))
    .order('image_url', { ascending: true, nullsFirst: false }).limit(limit);
  if (error) throw error;
  const rows: BrowseRow[] = ((data ?? []) as (DbProduct & { image_url: string | null })[]).map((r) => ({ ...toProduct(r), imageUrl: r.image_url }));
  return dealsFirst(await withPrices(rows));
}

/** Products sold by the most stores (the best to compare), for the opening screen. */
export async function topProducts(limit = 60): Promise<BrowseRow[]> {
  if (!supabase) return PRODUCTS.slice(0, limit);
  // The ready copy (product_cards_fast), not the live product_best view: that one took 15-23 s (measured 2026-12-23).
  // On the live site one cached call (api/top.ts) brings all three reads; elsewhere, or if it fails, the reads run here.
  const live = typeof window !== 'undefined' && /(^|\.)awfrlkom\.com$/.test(window.location.hostname);
  const bundle: { best: { product_id: number }[]; products: unknown[]; cards: CardRow[] } | null = live
    ? await fromSnapshot(`/api/top?n=${limit * 3}`).then((hit) => hit ?? fetch(`/api/top?n=${limit * 3}`)).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    : null;
  let best = bundle?.best;
  let data = bundle?.products as unknown[] | null | undefined;
  if (!bundle) {
    const res = await supabase.from('product_cards_fast').select('product_id').gte('store_count', 2).order('store_count', { ascending: false }).order('product_id', { ascending: false }).limit(limit * 3);
    if (res.error) throw res.error;
    best = res.data ?? [];
    if (!best.length) return [];
    data = (await supabase.from('products').select(`${PRODUCT_COLS},image_url`).in('id', best.map((b) => b.product_id))).data;
  }
  if (!best?.length) return [];
  const order = new Map(best.map((b, i) => [b.product_id, i]));
  const rows: BrowseRow[] = ((data ?? []) as (DbProduct & { image_url: string | null })[])
    .filter((r) => strictlyInScope(r.name_ar) && consumerOk(r.gpt_path, r.name_ar))
    .map((r) => ({ ...toProduct(r), imageUrl: r.image_url }))
    .sort((a, b) => order.get(a.id)! - order.get(b.id)!)
    .slice(0, limit);
  return withPrices(rows, bundle?.cards);
}

/** «الأكثر مقارنة» as a full page (Fawaz 2026-12-22: it should become the fullest section): every product sold by two
 * or more stores, in the current world, most stores first. Loaded in chunks so each call stays small. */
export async function comparedProducts(world: World, onFirst?: (rows: BrowseRow[]) => void, limit = 5000): Promise<BrowseRow[]> {
  if (!supabase) return [];
  const sb = supabase;
  // Every product sold by 2+ stores (no cap: Fawaz wants this to be the biggest section), in pages of 1000 ids.
  // One call per 1000: the product rows come embedded with the ids (saves a round trip, rule 4).
  // Ids from the ready copy (product_cards_fast), then the product rows in parallel chunks: the live product_best
  // view with embedded products took 17 s for the first page (measured 2026-12-23).
  const page = async (from: number, to: number) => {
    const { data: ids, error } = await sb.from('product_cards_fast').select('product_id').gte('store_count', 2)
      .order('store_count', { ascending: false }).order('product_id', { ascending: false }).range(from, to);
    if (error) throw error;
    const list = (ids ?? []).map((x: { product_id: number }) => x.product_id);
    const chunks: number[][] = [];
    for (let i = 0; i < list.length; i += 200) chunks.push(list.slice(i, i + 200));
    const got = (await Promise.all(chunks.map((c) => sb.from('products').select(`${PRODUCT_COLS},image_url`).in('id', c))))
      .flatMap((r) => (r.data ?? []) as (DbProduct & { image_url: string | null })[]);
    const order = new Map(list.map((id, i) => [id, i]));
    return got.sort((a, b) => order.get(a.id)! - order.get(b.id)!)
      .filter((r) => (world === 'devices' ? inDeviceWorld(r.gpt_path) : strictlyInScope(r.name_ar) && consumerOk(r.gpt_path, r.name_ar)))
      .map((r) => ({ ...toProduct(r), imageUrl: r.image_url }) as BrowseRow);
  };
  const price = async (list: BrowseRow[]) => {
    const parts: BrowseRow[][] = [];
    for (let i = 0; i < list.length; i += 100) parts.push(list.slice(i, i + 100));
    return (await Promise.all(parts.map((x) => withPrices(x)))).flat().filter((r) => (r.storeCount ?? 0) > 1);
  };
  // Speed (rule 4): the most-compared products (first 300 ids) show first; the rest load meanwhile and join when priced.
  const headRows = await page(0, 399);  // small first call: rule 4
  const first = await price(headRows);
  onFirst?.(first);
  const more = (await Promise.all([400, 1400, 2400, 3400].map((f) => page(f, f + 999)))).flat();
  const rest = await price([...more].slice(0, Math.max(0, limit - first.length)));
  return [...first, ...rest];
}

/** Hot deals (العروض النارية): real discounts of 15% or more seen in the last 7 days, from any source
 * (store sites, flyers, Instagram posts). Fake deals (price not below the 30-day average) are left out. */
/** Real discounts; kind 'food' = food and drinks, 'other' = every other discount (cleaning, care, diapers, kitchen tools...). */
/** Deals sit big on the home page, so only products already filed under a Google category are used: a new store's
 * items wait for the classifier (Astore's sunglasses showed as food deals before they were filed). */
export async function hotDeals(limit = 60, minPct = 15, kind: 'food' | 'other' = 'food'): Promise<BrowseRow[]> {
  if (!supabase) return [];
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
  // Fast: deals are ready per product (0028); fake deals were already left out when it was built.
  if (cardsReady) {
    const { data: ds, error: de } = await supabase.from('product_cards_fast').select('product_id,deal_store,deal_price,deal_was,deal_pct,deal_at')
      .gte('deal_pct', minPct).gte('deal_at', since).order('deal_pct', { ascending: false }).limit(limit * 5);
    if (!de && ds?.length) {
      const deal = new Map((ds as CardRow[]).map((d) => [d.product_id, d]));
      const { data: ps } = await supabase.from('products').select(`${PRODUCT_COLS},image_url`).in('id', [...deal.keys()]);
      const rows: BrowseRow[] = ((ps ?? []) as (DbProduct & { image_url: string | null })[])
        .filter((r) => !!r.gpt_path?.length && (kind === 'food' ? strictlyInScope(r.name_ar) && isFood(r.name_ar) : !isFood(r.name_ar) && !inDeviceWorld(r.gpt_path)))
        .map((r) => {
          const d = deal.get(r.id)!;
          return { ...toProduct(r), imageUrl: r.image_url, deal: { price: Number(d.deal_price), wasPrice: Number(d.deal_was), pct: d.deal_pct!, store: d.deal_store!, observedAt: d.deal_at! } };
        });
      return mixStores((await withPrices(rows)).filter((r) => bestDeal(r.deal!.price, r.minPrice)), limit);
    }
  }
  const { data: prices, error } = await supabase
    .from('latest_prices')
    .select('listing_id,price,was_price,in_stock,observed_at')
    .not('was_price', 'is', null)
    .eq('shareholder_only', false)
    .gte('observed_at', since)
    .order('observed_at', { ascending: false })
    .limit(2000);
  if (error) throw error;
  type P = { listing_id: number; price: number; was_price: number; in_stock: boolean; observed_at: string; pct: number };
  const cands = ((prices ?? []) as Omit<P, 'pct'>[])
    .map((p) => ({ ...p, price: Number(p.price), was_price: Number(p.was_price), pct: Math.round((1 - Number(p.price) / Number(p.was_price)) * 100) }))
    .filter((p) => p.in_stock !== false && p.pct >= minPct && p.pct <= 85)
    .sort((a, b) => b.pct - a.pct)
    .slice(0, limit * 8);
  if (!cands.length) return [];
  const ids = cands.map((p) => p.listing_id);
  const [{ data: avgs }, { data: listings }] = await Promise.all([
    supabase.from('listing_avg30').select('listing_id,avg_price,n').in('listing_id', ids),
    supabase.from('listings').select('id,product_id,store_id').in('id', ids),
  ]);
  const avg = new Map((avgs ?? []).map((a) => [a.listing_id, a]));
  const lst = new Map((listings ?? []).map((l) => [l.id, l]));
  const best = new Map<number, P & { store: string }>();
  for (const p of cands) {
    const a = avg.get(p.listing_id);
    if (a && a.n >= 2 && p.price >= Number(a.avg_price) * 0.995) continue; // fake deal: hidden
    const l = lst.get(p.listing_id);
    if (!l || best.has(l.product_id)) continue;
    best.set(l.product_id, { ...p, store: l.store_id });
    if (best.size >= limit * 5) break;
  }
  if (!best.size) return [];
  const { data: ps } = await supabase.from('products').select(`${PRODUCT_COLS},image_url`).in('id', [...best.keys()]);
  const rows: BrowseRow[] = ((ps ?? []) as (DbProduct & { image_url: string | null })[]).filter((r) => !!r.gpt_path?.length && (kind === 'food' ? strictlyInScope(r.name_ar) && isFood(r.name_ar) : !isFood(r.name_ar) && !inDeviceWorld(r.gpt_path))).map((r) => {
    const d = best.get(r.id)!;
    return { ...toProduct(r), imageUrl: r.image_url, deal: { price: d.price, wasPrice: d.was_price, pct: d.pct, store: d.store, observedAt: d.observed_at } };
  });
  return mixStores((await withPrices(rows)).filter((r) => bestDeal(r.deal!.price, r.minPrice)), limit);
}

/** Mix the stores: no single store takes more than a third of the list while others have deals. */
function mixStores(rows: BrowseRow[], limit: number): BrowseRow[] {
  const sorted = [...rows].sort((a, b) => b.deal!.pct - a.deal!.pct);
  const cap = Math.max(4, Math.ceil(limit / 3));
  const per = new Map<string, number>();
  const picked: BrowseRow[] = [];
  const rest: BrowseRow[] = [];
  for (const r of sorted) {
    const n = per.get(r.deal!.store) ?? 0;
    if (n < cap) { picked.push(r); per.set(r.deal!.store, n + 1); } else rest.push(r);
  }
  return [...picked, ...rest].slice(0, limit).sort((a, b) => b.deal!.pct - a.deal!.pct);
}

export type StoreCount = { id: string; nameAr: string; count: number; updated?: string | null };
/** Stores that have products, with how many. Al-Nader always comes first (Fawaz's home market). */
/**
 * Speed: lists that change only when prices are collected (every 6 hours) are kept in the browser for an hour
 * and shared between components, instead of 40 count calls on every visit.
 */
const memo = new Map<string, Promise<unknown>>();
function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = memo.get(key);
  if (hit) return hit as Promise<T>;
  const ls = typeof localStorage !== 'undefined' ? localStorage : null;
  try {
    const raw = ls?.getItem(`awf:${key}`);
    if (raw) {
      const { at, v } = JSON.parse(raw) as { at: number; v: T };
      if (Date.now() - at < ttlMs) {
        const p = Promise.resolve(v);
        memo.set(key, p);
        return p;
      }
    }
  } catch {}
  const p = load().then((v) => {
    try { ls?.setItem(`awf:${key}`, JSON.stringify({ at: Date.now(), v })); } catch {}
    return v;
  }, (e) => { memo.delete(key); throw e; });
  memo.set(key, p);
  return p;
}

export function storesWithProducts(): Promise<StoreCount[]> {
  return cached('stores-with-products', 3_600_000, loadStoresWithProducts);
}

async function loadStoresWithProducts(): Promise<StoreCount[]> {
  if (!supabase) return [];
  const stores = await getStores();
  // One call when the ready counts exist (0029), else one count per store.
  // Newest price time per store came with 0032; before it, the counts alone.
  let ready = await supabase.from('store_counts_fast').select('store_id,listings,updated');
  if (ready.error) ready = await supabase.from('store_counts_fast').select('store_id,listings');
  if (!ready.error && ready.data?.length) {
    const rows = ready.data as { store_id: string; listings: number; updated?: string | null }[];
    const n = new Map(rows.map((r) => [r.store_id, r]));
    return stores.map((s) => ({ id: s.id, nameAr: s.nameAr, count: n.get(s.id)?.listings ?? 0, updated: n.get(s.id)?.updated ?? null }))
      .filter((s) => s.count > 0 || s.id === 'nader')
      .sort((a, b) => b.count - a.count);
  }
  const counts = await Promise.all(
    stores.map(async (s) => {
      const { count } = await supabase!.from('listings').select('id', { count: 'exact', head: true }).eq('store_id', s.id);
      return { id: s.id, nameAr: s.nameAr, count: count ?? 0 };
    }),
  );
  return counts
    .filter((s) => s.count > 0 || s.id === 'nader')
    .sort((a, b) => b.count - a.count);
}

/** Co-ops ("الأسواق المركزية"), the ones with products first. */
export async function coopStores(): Promise<StoreCount[]> {
  if (!supabase) return [];
  const [all, counted] = await Promise.all([getStores(), storesWithProducts()]);
  const n = new Map(counted.map((s) => [s.id, s.count]));
  return all.filter((s) => s.isCoop).map((s) => ({ id: s.id, nameAr: s.nameAr, count: n.get(s.id) ?? 0 })).sort((a, b) => b.count - a.count);
}

/** Products and offers of every co-op, each card with its own co-op's price; biggest discounts first. */
export async function coopProducts(perStore = 60): Promise<BrowseRow[]> {
  const coops = (await coopStores()).filter((s) => s.count > 0);
  const lists = await Promise.all(coops.map((s) => storeProducts(s.id, perStore).catch(() => [] as BrowseRow[])));
  // Co-ops are a consumer page: their phones, toys and perfumes stay out.
  return lists.flat().filter((r) => consumerOk(r.gptPath, r.nameAr)).sort((a, b) => (b.discountPct ?? 0) - (a.discountPct ?? 0));
}

/** How many of a store's products fall in each department (only departments with products). */
/** Speed: only the departments shown in the current world are counted (all 28 at once made City Hyper's page take 8 s). */
export async function storeDepartmentCounts(storeId: string, depts: Department[] = ACTIVE_DEPARTMENTS): Promise<Record<string, number>> {
  if (!supabase) return {};
  const out: Record<string, number> = {};
  const fastOk = await supabase.from('store_cards_fast').select('id', { head: true, count: 'exact' }).eq('store_id', storeId).then((r) => !r.error, () => false);
  if (fastOk) {
    await Promise.all(depts.map(async (d) => {
      let q = supabase!.from('store_cards_fast').select('id', { count: 'exact', head: true }).eq('store_id', storeId);
      q = d.groups.every((g) => g.gpt?.length) ? q.overlaps('gpt_path', d.groups.flatMap((g) => g.gpt!))
        : consumerOnly(q, d.groups);
      const { count } = await q.not('search_norm', 'imatch', foodGuard(d.groups) ?? '^$');
      if (count) out[d.id] = count;
    }));
    return out;
  }
  await Promise.all(
    depts.map(async (d) => {
      let q = supabase!.from('listings').select('id,products!inner(id),latest_prices!inner(in_stock)', { count: 'exact', head: true }).eq('store_id', storeId).eq('latest_prices.in_stock', true);
      q = d.groups.every((g) => g.gpt?.length) ? q.overlaps('products.gpt_path', d.groups.flatMap((g) => g.gpt!))
        : consumerOnly(q, d.groups, 'products');
      const { count } = await q.not('products.search_norm', 'imatch', foodGuard(d.groups) ?? '^$');
      if (count) out[d.id] = count;
    }),
  );
  return out;
}

/** Store page from store_cards_fast (0051): in-stock items of one store, cheapest first (rule 15). */
async function storeProductsFast(storeId: string, limit: number, groups?: Group[], world?: World, offset = 0): Promise<BrowseRow[]> {
  let q = supabase!.from('store_cards_fast').select('product_id,price,was_price').eq('store_id', storeId);
  if (!groups && world) q = world === 'devices' ? q.overlaps('gpt_path', DEVICE_WORLD_LIST) : consumerOnly(q, []);
  if (groups) {
    q = groups.every((g) => g.gpt?.length) ? q.overlaps('gpt_path', groups.flatMap((g) => g.gpt!))
      : consumerOnly(q, groups);
    q = q.not('search_norm', 'imatch', foodGuard(groups) ?? '^$');
  }
  const { data: ls, error } = await q.order('price', { ascending: true }).order('id').range(offset, offset + limit - 1) as { data: { product_id: number; price: number; was_price: number | null }[] | null; error: unknown };
  if (error) throw error;
  const own = new Map<number, BrowseRow['atStore']>();
  for (const l of ls ?? []) if (!own.has(l.product_id)) own.set(l.product_id, { store: storeId, price: Number(l.price), was: l.was_price != null ? Number(l.was_price) : null, inStock: true });
  const ids = [...own.keys()];
  if (!ids.length) return [];
  const got: (DbProduct & { image_url: string | null })[] = [];
  for (let i = 0; i < ids.length; i += 300) {
    const { data } = await supabase!.from('products').select(`${PRODUCT_COLS},image_url`).in('id', ids.slice(i, i + 300));
    got.push(...((data ?? []) as (DbProduct & { image_url: string | null })[]));
  }
  const rows: BrowseRow[] = got.map((r) => ({ ...toProduct(r), imageUrl: r.image_url }));
  return (await withPrices(rows)).filter((r) => own.has(r.id)).map((r) => {
    const o = own.get(r.id)!;
    const pct = o.was && o.was > o.price ? Math.round((1 - o.price / o.was) * 100) : 0;
    return { ...r, atStore: o, discountPct: pct >= 5 && pct <= 85 ? pct : undefined, discountPrice: o.price, discountWas: o.was ?? undefined, discountStore: storeId };
  }).sort((a, b) => a.atStore!.price - b.atStore!.price);
}

/** Products one store sells, newest first; only those in the given groups when groups are passed. */
export async function storeProducts(storeId: string, limit = 90, groups?: Group[], world?: World, offset = 0): Promise<BrowseRow[]> {
  if (!supabase) return [];
  // Ready copy (0051): one indexed read, cheapest first, whole store reachable page by page. Old path if missing.
  const fast = await storeProductsFast(storeId, limit, groups, world, offset).catch(() => null);
  if (fast) return fast;
  if (offset) return [];
  // Only listings the store has in stock now (Fawaz 2026-12-22: remove unavailable products); City Hyper and Mumzworld
  // list about 80% of their pages as out of stock.
  let q = supabase.from('listings').select(groups || world ? 'id,product_id,products!inner(id),latest_prices!inner(in_stock)' : 'id,product_id,latest_prices!inner(in_stock)')
    .eq('store_id', storeId).eq('latest_prices.in_stock', true);
  // «الكل» on a store page: pick the store's products of the current world in the query itself. Picking the newest
  // 120 and filtering after left Mumzworld empty (its newest products were not filed yet).
  if (!groups && world) q = world === 'devices' ? q.overlaps('products.gpt_path', DEVICE_WORLD_LIST) : consumerOnly(q, [], 'products');
  if (groups) {
    q = groups.every((g) => g.gpt?.length) ? q.overlaps('products.gpt_path', groups.flatMap((g) => g.gpt!))
      : consumerOnly(q, groups, 'products');
    q = q.not('products.search_norm', 'imatch', foodGuard(groups) ?? '^$');
  }
  const { data: ls, error } = await q.order('id', { ascending: false }).limit(limit) as { data: { id: number; product_id: number }[] | null; error: unknown };
  if (error) throw error;
  const { data: lp } = await supabase.from('latest_prices').select('listing_id,price,was_price,in_stock').in('listing_id', (ls ?? []).map((l) => l.id)).eq('shareholder_only', false);
  const own = new Map<number, BrowseRow['atStore']>();
  for (const l of ls ?? []) {
    const p = lp?.find((x) => x.listing_id === l.id);
    // Out-of-stock products are not shown at all (Fawaz 2026-12-22).
    if (p && p.in_stock !== false) own.set(l.product_id, { store: storeId, price: Number(p.price), was: p.was_price != null ? Number(p.was_price) : null, inStock: p.in_stock !== false });
  }
  const ids = [...new Set((ls ?? []).map((l) => l.product_id))];
  if (!ids.length) return [];
  const { data } = await supabase.from('products').select(`${PRODUCT_COLS},image_url`).in('id', ids);
  const order = new Map(ids.map((id, i) => [id, i]));
  const rows: BrowseRow[] = ((data ?? []) as (DbProduct & { image_url: string | null })[])
    .map((r) => ({ ...toProduct(r), imageUrl: r.image_url }))
    .sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  // On a store's page every card shows THAT store's price, name and discount, never another store's.
  const withOwn = (await withPrices(rows)).filter((r) => own.has(r.id)).map((r) => {
    const o = own.get(r.id)!;
    const pct = o.was && o.was > o.price ? Math.round((1 - o.price / o.was) * 100) : 0;
    return { ...r, atStore: o, discountPct: pct >= 5 && pct <= 85 ? pct : undefined, discountPrice: o.price, discountWas: o.was ?? undefined, discountStore: storeId };
  });
  const cheap = (r: BrowseRow) => r.atStore!.price;
  return withOwn.sort((a, b) => Number(b.atStore!.inStock) - Number(a.atStore!.inStock) || (b.discountPct ?? 0) - (a.discountPct ?? 0) || cheap(a) - cheap(b));
}

/** Daily essentials (السلع الأساسية): words to look for and words that rule a product out (normalised: ة→ه, أ→ا). */
export const ESSENTIALS: { id: string; icon: string; name: string; any: string[]; not?: string[] }[] = [
  { id: 'laban', icon: '🥛', name: 'لبن', any: ['لبن'], not: ['لبنه', 'شوكولا', 'فراول', 'مانجو', 'بودر', 'جبن', 'قشطه', 'نكهه'] },
  { id: 'roob', icon: '🥣', name: 'روب / زبادي', any: ['روب', 'زبادي', 'yoghurt', 'yogurt'], not: ['شراب', 'مشروب', 'فراول', 'فواكه'] },
  { id: 'milk', icon: '🍼', name: 'حليب', any: ['حليب'], not: ['بودر', 'مجفف', 'شوكولا', 'فراول', 'كاكاو', 'قهوه', 'لاتيه', 'موز', 'نكهه', 'بنكهه', 'شاي', 'كراك', 'رضع', 'اطفال', 'جوز الهند', 'مكثف', 'كريمه', 'صابون', 'لوشن', 'شامبو', 'غسول', 'ماكينه', 'فانيلا', 'رغوه'] },
  { id: 'chicken', icon: '🐔', name: 'دجاج كامل', any: ['دجاج', 'دياي'], not: ['صدور', 'صدر', 'فخذ', 'افخاذ', 'اجنحه', 'نقانق', 'برجر', 'برقر', 'ناجت', 'شيبس', 'مرق', 'شوربه', 'نودلز', 'معكرونه', 'بهارات', 'مكعب', 'لانشون', 'مرتديلا', 'كبده', 'قوانص', 'فرانكفورتر'] },
  { id: 'breast', icon: '🍗', name: 'صدور دجاج', any: ['صدور دجاج', 'صدر دجاج', 'chicken breast'], not: ['لانشون', 'مرتديلا', 'مدخن'] },
  { id: 'meat', icon: '🥩', name: 'لحم', any: ['لحم', 'غنم', 'عجل', 'بقر'], not: ['برجر', 'برقر', 'مرق', 'معلب', 'لانشون', 'مرتديلا', 'نقانق', 'مكعب', 'بهارات', 'سمبوسه', 'شوربه', 'كلاب', 'قطط', 'حليب', 'جبن', 'زبده'] },
  { id: 'burger', icon: '🍔', name: 'برقر', any: ['برجر', 'برقر', 'burger'], not: ['خبز', 'صوص', 'بهارات', 'شيبس'] },
  { id: 'rice', icon: '🍚', name: 'رز', any: ['رز ', 'ارز', 'basmati', 'بسمتي'], not: ['حليب', 'شيبس', 'كيك', 'رقائق', 'معكرونه', 'نشا'] },
  { id: 'sugar', icon: '🧂', name: 'سكر', any: ['سكر'], not: ['خالي', 'بدون', 'حلويات', 'دايت', 'زيرو', 'علكه', 'مشروب', 'عصير'] },
  { id: 'oil', icon: '🫒', name: 'زيت طبخ', any: ['زيت ذره', 'زيت دوار', 'زيت نباتي', 'زيت طبخ', 'زيت قلي', 'زيت كانولا', 'زيت عباد', 'زيت زيتون'], not: ['شعر', 'جسم', 'محرك', 'مساج', 'بشره'] },
  { id: 'eggs', icon: '🥚', name: 'بيض', any: ['بيض'], not: ['بيضاء', 'بيضاوي', 'ابيض', 'شوكولا', 'معكرونه', 'نودلز'] },
  { id: 'bread', icon: '🍞', name: 'خبز', any: ['خبز', 'صمون', 'تميس'], not: ['فتات', 'محمص', 'مكينه', 'ماكينه', 'محمصه'] },
];

const normAr = (s: string) => s.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');

/** Cheapest products for one essential, from every store, real current prices only. */
export async function essentialRows(id: string, limit = 12): Promise<BrowseRow[]> {
  const e = ESSENTIALS.find((x) => x.id === id);
  if (!e || !supabase) return [];
  const or = e.any.map((w) => `search_norm.ilike.%${normAr(w)}%`).join(',');
  const { data, error } = await supabase.from('products').select(`${PRODUCT_COLS},image_url,search_norm`).or(or).limit(300);
  if (error) throw error;
  const not = (e.not ?? []).map(normAr);
  const esc = (w: string) => w.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const anyRe = new RegExp(`(^|[\\s(\\-–/])(و|ب)?(ال)?(${e.any.map((w) => esc(normAr(w))).join('|')})(ه|ات)?(?=$|[\\s,()\\-–/0-9])`);
  const rows: BrowseRow[] = ((data ?? []) as (DbProduct & { image_url: string | null; search_norm: string })[])
    // Whole words only (optionally with ال / و / ب in front): "روب" must not match "تروبيكال" or "دروب".
    .filter((r) => anyRe.test(r.search_norm) && !not.some((w) => r.search_norm.includes(w)) && consumerOk(r.gpt_path, r.name_ar))
    .map((r) => ({ ...toProduct(r), imageUrl: r.image_url }));
  const priced = (await withPrices(rows)).filter((r) => r.minPrice != null || r.bestUnitPrice != null);
  // Liquids by container price (Fawaz's choice), the rest by price per kg / piece.
  return dealsFirst(priced).slice(0, limit);
}

/** Site-wide numbers for the home page: products with a price, stores with products, last price time. */
export async function siteStats(): Promise<{ products: number; stores: number; updated: string | null }> {
  if (!supabase) return { products: 0, stores: 0, updated: null };
  const [{ count }, stores] = await Promise.all([
    // An estimate: an exact count over 130k+ products took 15 s (measured 2026-12-23).
    supabase.from('products').select('id', { count: 'estimated', head: true }),
    storesWithProducts(),
  ]);
  // Newest price time from the ready store counts: the price_observations sort took 5 s (measured 2026-12-23).
  let updated = stores.map((s) => s.updated).filter(Boolean).sort().pop() ?? null;
  if (!updated) {
    const last = await supabase.from('price_observations').select('observed_at').order('observed_at', { ascending: false }).limit(1);
    updated = last.data?.[0]?.observed_at ?? null;
  }
  return { products: count ?? 0, stores: stores.filter((s) => s.count > 0).length, updated };
}
