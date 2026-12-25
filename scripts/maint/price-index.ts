// «مؤشر غلاء الكويت» (fixed feature 14): the price of one fixed basket of everyday products, every day.
// Each product counts at its cheapest in-stock price that day (same size only); a product with no price today keeps its last price.
// The month's figure is the average of its days. Output: index/kuwait.json on the images branch (INDEX_OUT).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const url = process.env.SUPABASE_URL!, key = process.env.SUPABASE_ANON_KEY!;
const out = process.env.INDEX_OUT ?? '/tmp/kuwait.json';
const H = { apikey: key, authorization: `Bearer ${key}` };
const basket: { id: number; name: string }[] = JSON.parse(readFileSync(new URL('./index-basket.json', import.meta.url), 'utf8'));

type Day = { date: string; total: number; prices: Record<string, number> };
type File = { updated: string; config?: number[]; basket: { id: number; name: string }[]; days: Day[]; months: { month: string; total: number; days: number; change: number | null }[] };

async function get<T>(path: string): Promise<T> {
  for (const wait of [0, 5000, 20000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    const res = await fetch(`${url}/rest/v1/${path}`, { headers: H });
    if (res.ok) return res.json() as Promise<T>;
  }
  throw new Error(`${path} failed`);
}

const ids = basket.map((b) => b.id);
const listings = await get<{ id: number; product_id: number; qty: number; pack_count: number }[]>(`listings?select=id,product_id,qty,pack_count&product_id=in.(${ids})`);
const prices = await get<{ listing_id: number; price: number; in_stock: boolean | null }[]>(`latest_prices?select=listing_id,price,in_stock&shareholder_only=eq.false&listing_id=in.(${listings.map((l) => l.id)})`);

/** Each product's cheapest in-stock price, among listings of its usual size; `price(listingId)` gives a listing's latest price. */
function dayPrices(price: (listingId: number) => { price: number; in_stock: boolean | null } | undefined, carry: Record<string, number> = {}): Record<string, number> {
  const outP: Record<string, number> = {};
  for (const b of basket) {
    const ls = listings.filter((l) => l.product_id === b.id);
    // The usual size of this product, so a carton in one store is not compared with a single in another.
    const sizes = new Map<string, number>();
    for (const l of ls) { const k = `${l.qty}x${l.pack_count}`; sizes.set(k, (sizes.get(k) ?? 0) + 1); }
    const usual = [...sizes.entries()].sort((a, c) => c[1] - a[1])[0]?.[0];
    const p = ls.filter((l) => `${l.qty}x${l.pack_count}` === usual).map((l) => price(l.id)).filter((x) => x && x.in_stock !== false).map((x) => Number(x!.price));
    const v = p.length ? Math.min(...p) : carry[b.id];
    if (v != null) outP[b.id] = v;
  }
  return outP;
}

let old: File | null = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : null;
// A changed basket (Fawaz 2026-12-25: water, coffee and mayonnaise left the site, replaced by sugar, oil, pasta and
// chicken) rebuilds the whole series from the price history, so the swap never shows as a price rise or fall.
if (old && old.config?.join() !== ids.join()) { console.log('basket changed: rebuilding the index from the price history'); old = null; }
// First run: rebuild the earlier days from the price history, so the index does not start empty.
if (!old) {
  const hist = await get<{ listing_id: number; price: number; in_stock: boolean | null; observed_at: string }[]>(
    `price_observations?select=listing_id,price,in_stock,observed_at&shareholder_only=eq.false&listing_id=in.(${listings.map((l) => l.id)})&order=observed_at.asc&limit=10000`);
  const dates = [...new Set(hist.map((h) => new Date(Date.parse(h.observed_at) + 3 * 36e5).toISOString().slice(0, 10)))].sort();
  const pastDays: Day[] = [];
  for (const date of dates) {
    const end = Date.parse(date + 'T21:00:00Z'); // end of that Kuwait day
    const latest = new Map<number, { price: number; in_stock: boolean | null }>();
    for (const h of hist) if (Date.parse(h.observed_at) < end) latest.set(h.listing_id, h);
    pastDays.push({ date, total: 0, prices: dayPrices((id) => latest.get(id), pastDays.at(-1)?.prices) });
  }
  old = { updated: '', basket, days: pastDays, months: [] };
}
const latestNow = new Map(prices.map((p) => [p.listing_id, p]));
const today = new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10); // Kuwait date
const day: Day = { date: today, total: 0, prices: dayPrices((id) => latestNow.get(id), old.days.at(-1)?.prices) };
// Only products priced on every day are summed, so a product joining later does not look like a price rise.
// Early days before most of the basket was being collected are left out.
let days = [...old.days.filter((d) => d.date !== today), day];
const first = days.findIndex((d) => Object.keys(d.prices).length >= basket.length * 0.9);
days = days.slice(Math.max(0, first));
const common = ids.filter((id) => days.every((d) => d.prices[id] != null));
for (const d of days) d.total = Math.round(common.reduce((s, id) => s + d.prices[id], 0) * 1000) / 1000;

const byMonth = new Map<string, number[]>();
for (const d of days) byMonth.set(d.date.slice(0, 7), [...(byMonth.get(d.date.slice(0, 7)) ?? []), d.total]);
const months: File['months'] = [];
for (const [month, totals] of [...byMonth.entries()].sort()) {
  const total = Math.round((totals.reduce((s, t) => s + t, 0) / totals.length) * 1000) / 1000;
  const prev = months.at(-1);
  months.push({ month, total, days: totals.length, change: prev ? Math.round(((total - prev.total) / prev.total) * 1000) / 10 : null });
}
const file: File = { updated: new Date().toISOString(), config: ids, basket: basket.filter((b) => common.includes(b.id)), days, months };
writeFileSync(out, JSON.stringify(file, null, 1));
console.log(`basket ${common.length} products, today ${day.total} KWD`, months.at(-1));
