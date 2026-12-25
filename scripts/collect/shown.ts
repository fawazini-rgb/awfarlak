// What the site shows now for a store, and marking what the store no longer sells as out of stock.
// Without this a product the store took down kept its last price on the site (Makani: 49 of 475 on 2026-12-25).
import type { Item } from './lib.ts';

export type Shown = {
  url: string; external_id: string | null; qty: number; pack_count: number;
  products: { name_ar: string; match_key: string; unit: Item['unit']; category: string | null } | null;
  latest_prices: { price: number; was_price: number | null; observed_at: string }[];
};

/** In-stock listings of a store, read with the public key; null when they could not all be read. */
export async function shownListings(store: string): Promise<Shown[] | null> {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const out: Shown[] = [];
  const select = 'url,external_id,qty,pack_count,products(name_ar,match_key,unit,category),latest_prices!inner(price,was_price,observed_at)';
  for (;;) {
    const r = await fetch(`${url}/rest/v1/listings?select=${select}&latest_prices.in_stock=eq.true&store_id=eq.${store}&order=id`, { headers: { apikey: key, range: `${out.length}-${out.length + 999}` } }).catch(() => null);
    if (!r?.ok) return null;
    const page = (await r.json()) as Shown[];
    out.push(...page);
    if (page.length < 1000) return out;
  }
}

/** The same listing at its last price, out of stock: it is hidden, and comes back by itself when the store sells it again. */
export function soldOut(s: Shown): Item | null {
  const p = s.products, last = s.latest_prices[0];
  if (!p || !last) return null;
  return {
    name: p.name_ar, url: s.url, external_id: s.external_id, price: Number(last.price), old_price: last.was_price == null ? null : Number(last.was_price),
    qty: Number(s.qty), pack_count: s.pack_count, unit: p.unit, category: p.category ?? 'أخرى', match_key: p.match_key, in_stock: false,
  };
}

/** Listings missing from the store's full catalogue. Nothing when too many are missing: that is a bad read, not a clearance. */
export function goneFrom(feed: Set<string>, shown: Shown[], maxShare = 0.25): Shown[] {
  const gone = shown.filter((s) => s.external_id && !feed.has(s.external_id));
  return gone.length > 20 && gone.length > shown.length * maxShare ? [] : gone;
}

/** Pages to read this run: what the site shows first, longest unread first; the rest of the budget for new pages. */
export function readingQueue(shown: Shown[], fresh: string[], budget: number, freshShare = 0.25): string[] {
  const known = [...shown].sort((a, b) => a.latest_prices[0].observed_at.localeCompare(b.latest_prices[0].observed_at)).map((s) => s.url);
  const forFresh = Math.min(fresh.length, Math.max(Math.floor(budget * freshShare), budget - known.length));
  return [...new Set([...known.slice(0, budget - forFresh), ...fresh.slice(0, forFresh)])];
}
