import { OFFERS, PRODUCTS } from './sample-data';
import { DIALECT, matches } from './search';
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

export async function searchProducts(q: string, category?: string): Promise<Product[]> {
  if (!supabase) {
    return PRODUCTS.filter((p) => (!category || p.category === category) && matches(p, q));
  }
  let query = supabase.from('products').select('id,gtin,model_no,name_ar,name_en,category,unit,freshness_class').limit(50);
  if (category) query = query.eq('category', category);
  const [{ data, error }, dict] = await Promise.all([query, loadDialect()]);
  if (error) throw error;
  // Dialect + typo matching runs on the client for now; move to a search function when the catalog grows.
  return (data as DbProduct[]).map(toProduct).filter((p) => matches(p, q, dict));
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
      avg30: avgs?.find((a) => a.listing_id === l.id)?.avg_price ?? null,
      rating: rating?.avg_stars ?? null, ratingCount: rating?.n ?? 0,
    });
  }
  return out;
}

/** Buy links go through here so affiliate tags can be added later without app changes. */
export async function logOutbound(listingId: number) {
  await supabase?.from('outbound_clicks').insert({ listing_id: listingId });
}
