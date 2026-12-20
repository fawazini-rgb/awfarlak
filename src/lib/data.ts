import { OFFERS, PRODUCTS } from './sample-data';
import { DIALECT, expandQuery, matches, normalize } from './search';
import { groupsOr, inGroup, strictlyInScope, type Group } from './taxonomy';
import { supabase } from './supabase';
import type { Offer, Product, Store } from './types';

export const usingSampleData = !supabase;

type DbProduct = { id: number; gtin: string | null; model_no: string | null; name_ar: string; name_en: string | null; category: string; unit: Product['unit']; freshness_class: Product['freshnessClass'] };
const toProduct = (r: DbProduct): Product => ({
  id: r.id, gtin: r.gtin, modelNo: r.model_no, nameAr: r.name_ar, nameEn: r.name_en,
  category: r.category, unit: r.unit, freshnessClass: r.freshness_class,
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
  /** Set on "hot deals": the discounted listing behind this card. */
  deal?: { price: number; wasPrice: number; pct: number; store: string; observedAt: string };
  /** Cheapest current price of one item, its store, and how much cheaper it is than the dearest store (%). */
  minPrice?: number;
  cheapestStore?: string;
  savingPct?: number;
};

type CompareRow = { product_id: number; store_count: number; min_unit: number; min_price?: number; cheapest_store?: string; saving_pct?: number; best_unit_price?: number };
let compareView: 'product_compare' | 'product_best' = 'product_compare';

/** Adds current prices to products. Uses product_compare (0007) and falls back to product_best. */
async function withPrices<T extends SearchRow>(rows: T[]): Promise<T[]> {
  if (!supabase || !rows.length) return rows;
  const ids = rows.map((r) => r.id);
  const view = compareView;
  let res = await supabase.from(view).select('*').in('product_id', ids);
  if (res.error && view === 'product_compare') {
    compareView = 'product_best';
    res = await supabase.from('product_best').select('*').in('product_id', ids);
  }
  const by = new Map(((res.data ?? []) as CompareRow[]).map((b) => [b.product_id, b]));
  return rows.map((r) => {
    const b = by.get(r.id);
    if (!b) return r;
    return {
      ...r,
      bestUnitPrice: Number(b.min_unit ?? b.best_unit_price),
      storeCount: b.store_count,
      minPrice: b.min_price != null ? Number(b.min_price) : undefined,
      cheapestStore: b.cheapest_store,
      savingPct: b.saving_pct != null ? Number(b.saving_pct) : undefined,
    };
  });
}

/** Products cheaper in one store than another by the widest margin. Empty before 0007 is applied. */
export async function biggestSavings(limit = 20): Promise<SearchRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('product_compare').select('product_id').gte('store_count', 2).order('saving_pct', { ascending: false }).limit(limit);
  if (error || !data?.length) return [];
  const { data: ps } = await supabase.from('products').select(`${PRODUCT_COLS},image_url`).in('id', data.map((d) => d.product_id));
  const order = new Map(data.map((d, i) => [d.product_id, i]));
  const rows: SearchRow[] = ((ps ?? []) as (DbProduct & { image_url: string | null })[])
    .filter((r) => strictlyInScope(r.name_ar))
    .map((r) => ({ ...toProduct(r), imageUrl: r.image_url }))
    .sort((a, b) => order.get(a.id)! - order.get(b.id)!)
    .slice(0, limit);
  return withPrices(rows);
}

const PRODUCT_COLS = 'id,gtin,model_no,name_ar,name_en,category,unit,freshness_class';

export async function searchProducts(q: string, category?: string): Promise<SearchRow[]> {
  if (!supabase) {
    return PRODUCTS.filter((p) => (!category || p.category === category) && matches(p, q));
  }
  const dict = await loadDialect();
  const words = expandQuery(q, dict);
  const run = async (col: 'search_norm' | 'search_text') => {
    let query = supabase!.from('products').select(`${PRODUCT_COLS},image_url`).limit(40);
    if (category) query = query.eq('category', category);
    for (const w of words) query = query.ilike(col, `%${w}%`);
    return query;
  };
  let { data, error } = await run('search_norm');
  if (error) ({ data, error } = await run('search_text')); // before 0005_search.sql is applied
  if (error) throw error;
  let rows: SearchRow[] = (data as (DbProduct & { image_url?: string | null })[]).map((r) => ({ ...toProduct(r), imageUrl: r.image_url }));
  // Nothing found: allow one typo by searching the first letters, then filter on the client.
  if (!rows.length && words.some((w) => w.length > 3)) {
    let query = supabase.from('products').select(`${PRODUCT_COLS},image_url`).limit(200);
    for (const w of words) query = query.ilike('search_text', `%${w.slice(0, 3)}%`);
    const res = await query;
    rows = ((res.data ?? []) as (DbProduct & { image_url?: string | null })[]).map((r) => ({ ...toProduct(r), imageUrl: r.image_url })).filter((p) => matches(p, q, dict));
  }
  return withPrices(rows);
}

export async function getCategories(): Promise<string[]> {
  if (!supabase) return [...new Set(PRODUCTS.map((p) => p.category))];
  const { data } = await supabase.from('products').select('category').limit(1000);
  const counts = new Map<string, number>();
  for (const r of data ?? []) counts.set(r.category, (counts.get(r.category) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
}

export async function getProduct(id: number): Promise<Product | null> {
  if (!supabase) return PRODUCTS.find((p) => p.id === id) ?? null;
  const { data, error } = await supabase.from('products').select('id,gtin,model_no,name_ar,name_en,category,unit,freshness_class').eq('id', id).maybeSingle();
  if (error) throw error;
  return data ? toProduct(data as DbProduct) : null;
}

export async function getOffers(productId: number): Promise<Offer[]> {
  if (!supabase) return OFFERS[productId] ?? [];
  const { data: listings, error } = await supabase
    .from('listings')
    .select('id,url,qty,pack_count,store:stores(id,name_ar,kind,area,delivery_fee,min_order,website,is_coop)')
    .eq('product_id', productId);
  if (error) throw error;
  const ids = (listings ?? []).map((l) => l.id);
  if (!ids.length) return [];
  const [{ data: prices }, { data: avgs }, { data: rating }] = await Promise.all([
    supabase.from('latest_prices').select('*').in('listing_id', ids),
    supabase.from('listing_avg30').select('*').in('listing_id', ids),
    supabase.from('product_rating_summary').select('*').eq('product_id', productId).maybeSingle(),
  ]);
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
    });
  }
  return out;
}

/** Buy links go through here so affiliate tags can be added later without app changes. */
export async function logOutbound(listingId: number) {
  await supabase?.from('outbound_clicks').insert({ listing_id: listingId });
}

export async function getStores(): Promise<Store[]> {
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
  const col = /^[0-9]{8,14}$/.test(c) ? 'gtin' : 'model_no';
  const { data } = await supabase.from('products').select('id,gtin,model_no,name_ar,name_en,category,unit,freshness_class').eq(col, c).maybeSingle();
  return data ? toProduct(data as DbProduct) : null;
}

export type BrowseRow = SearchRow;

/** Products for one browse group (or a whole department), cheapest-known first, with pictures. */
export async function browseProducts(groups: Group[], limit = 60): Promise<BrowseRow[]> {
  if (!supabase) {
    return PRODUCTS.filter((p) => groups.some((g) => inGroup(normalize(`${p.nameAr} ${p.nameEn ?? ''}`), g)));
  }
  const query = supabase.from('products').select(`${PRODUCT_COLS},image_url`).or(groupsOr(groups));
  const { data, error } = await query.order('image_url', { ascending: true, nullsFirst: false }).limit(limit);
  if (error) throw error;
  const rows: BrowseRow[] = (data as (DbProduct & { image_url: string | null })[]).map((r) => ({ ...toProduct(r), imageUrl: r.image_url }));
  return (await withPrices(rows)).sort((a, b) => (b.storeCount ?? 0) - (a.storeCount ?? 0) || Number(!!b.imageUrl) - Number(!!a.imageUrl));
}

/** Products sold by the most stores (the best to compare), for the opening screen. */
export async function topProducts(limit = 60): Promise<BrowseRow[]> {
  if (!supabase) return PRODUCTS.slice(0, limit);
  const { data: best, error } = await supabase.from('product_best').select('product_id').order('store_count', { ascending: false }).order('product_id', { ascending: false }).limit(limit * 3);
  if (error) throw error;
  if (!best?.length) return [];
  const { data } = await supabase.from('products').select(`${PRODUCT_COLS},image_url`).in('id', best.map((b) => b.product_id));
  const order = new Map(best.map((b, i) => [b.product_id, i]));
  const rows: BrowseRow[] = ((data ?? []) as (DbProduct & { image_url: string | null })[])
    .filter((r) => strictlyInScope(r.name_ar))
    .map((r) => ({ ...toProduct(r), imageUrl: r.image_url }))
    .sort((a, b) => order.get(a.id)! - order.get(b.id)!)
    .slice(0, limit);
  return withPrices(rows);
}

/** Hot deals (العروض النارية): real discounts of 15% or more seen in the last 7 days, from any source
 * (store sites, flyers, Instagram posts). Fake deals (price not below the 30-day average) are left out. */
export async function hotDeals(limit = 60, minPct = 15): Promise<BrowseRow[]> {
  if (!supabase) return [];
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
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
    .slice(0, limit * 4);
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
    if (best.size >= limit * 2) break;
  }
  if (!best.size) return [];
  const { data: ps } = await supabase.from('products').select(`${PRODUCT_COLS},image_url`).in('id', [...best.keys()]);
  const rows: BrowseRow[] = ((ps ?? []) as (DbProduct & { image_url: string | null })[]).filter((r) => strictlyInScope(r.name_ar)).map((r) => {
    const d = best.get(r.id)!;
    return { ...toProduct(r), imageUrl: r.image_url, deal: { price: d.price, wasPrice: d.was_price, pct: d.pct, store: d.store, observedAt: d.observed_at } };
  });
  const sorted = (await withPrices(rows)).sort((a, b) => b.deal!.pct - a.deal!.pct);
  // Mix the stores: no single store takes more than a third of the list while others have deals.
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

export type StoreCount = { id: string; nameAr: string; count: number };
/** Stores that have products, with how many. Al-Nader always comes first (Fawaz's home market). */
export async function storesWithProducts(): Promise<StoreCount[]> {
  if (!supabase) return [];
  const stores = await getStores();
  const counts = await Promise.all(
    stores.map(async (s) => {
      const { count } = await supabase!.from('listings').select('id', { count: 'exact', head: true }).eq('store_id', s.id);
      return { id: s.id, nameAr: s.nameAr, count: count ?? 0 };
    }),
  );
  return counts
    .filter((s) => s.count > 0 || s.id === 'nader')
    .sort((a, b) => Number(b.id === 'nader') - Number(a.id === 'nader') || b.count - a.count);
}

/** Products one store sells, newest first. */
export async function storeProducts(storeId: string, limit = 90): Promise<BrowseRow[]> {
  if (!supabase) return [];
  const { data: ls, error } = await supabase.from('listings').select('product_id').eq('store_id', storeId).order('id', { ascending: false }).limit(limit);
  if (error) throw error;
  const ids = [...new Set((ls ?? []).map((l) => l.product_id))];
  if (!ids.length) return [];
  const { data } = await supabase.from('products').select(`${PRODUCT_COLS},image_url`).in('id', ids);
  const order = new Map(ids.map((id, i) => [id, i]));
  const rows: BrowseRow[] = ((data ?? []) as (DbProduct & { image_url: string | null })[])
    .filter((r) => strictlyInScope(r.name_ar) || storeId === 'nader')
    .map((r) => ({ ...toProduct(r), imageUrl: r.image_url }))
    .sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  return withPrices(rows);
}
