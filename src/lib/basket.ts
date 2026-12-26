// «سلة المقاضي» (fixed feature 10): the shopping list, kept on this device, with how many of each.
import { useEffect, useState } from 'react';

export type BasketItem = { id: number; n: number };

const KEY = 'awf-basket';
let items: BasketItem[] = [];
try {
  if (typeof localStorage !== 'undefined') items = JSON.parse(localStorage.getItem(KEY) ?? '[]');
} catch { items = []; }
const listeners = new Set<(b: BasketItem[]) => void>();

function save(next: BasketItem[]) {
  items = next;
  try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* private mode */ }
  for (const l of listeners) l(items);
}

export function addToBasket(id: number) {
  const it = items.find((x) => x.id === id);
  save(it ? items.map((x) => (x.id === id ? { ...x, n: x.n + 1 } : x)) : [...items, { id, n: 1 }]);
}

export function setBasketCount(id: number, n: number) {
  save(n <= 0 ? items.filter((x) => x.id !== id) : items.map((x) => (x.id === id ? { ...x, n } : x)));
}

export function clearBasket() { save([]); }
export const getBasket = () => items;
export function setBasket(next: BasketItem[]) { save(next.map((x) => ({ ...x }))); }
export function onBasket(f: (b: BasketItem[]) => void) { listeners.add(f); return () => { listeners.delete(f); }; }

export function useBasket() {
  const [list, setList] = useState(items);
  useEffect(() => {
    listeners.add(setList);
    return () => { listeners.delete(setList); };
  }, []);
  return list;
}

/** One store's offer for one basket line: the price for one, and the size it is for. */
export type LineOffer = { storeId: string; storeName: string; price: number; size: string; url?: string | null; old?: boolean };
export type Line = { id: number; n: number; name: string; imageUrl?: string | null; offers: LineOffer[] };

export type StorePlan = { storeId: string; storeName: string; total: number; have: number; missing: string[] };

/** Every store's total for the lines it has, best first: most lines covered, then cheapest. */
export function storePlans(lines: Line[]): StorePlan[] {
  const by = new Map<string, StorePlan>();
  for (const l of lines) {
    for (const o of l.offers) {
      const p = by.get(o.storeId) ?? { storeId: o.storeId, storeName: o.storeName, total: 0, have: 0, missing: [] };
      p.total += o.price * l.n;
      p.have += 1;
      by.set(o.storeId, p);
    }
  }
  for (const p of by.values()) {
    p.missing = lines.filter((l) => !l.offers.some((o) => o.storeId === p.storeId)).map((l) => l.name);
  }
  return [...by.values()].sort((a, b) => b.have - a.have || a.total - b.total);
}

/** Each line at its cheapest store: the lowest possible total, grouped by store. */
export function splitPlan(lines: Line[]): { total: number; stores: { storeId: string; storeName: string; total: number; names: string[] }[]; none: string[] } {
  const by = new Map<string, { storeId: string; storeName: string; total: number; names: string[] }>();
  const none: string[] = [];
  let total = 0;
  for (const l of lines) {
    const o = [...l.offers].sort((a, b) => a.price - b.price)[0];
    if (!o) { none.push(l.name); continue; }
    const s = by.get(o.storeId) ?? { storeId: o.storeId, storeName: o.storeName, total: 0, names: [] };
    s.total += o.price * l.n;
    s.names.push(l.name);
    by.set(o.storeId, s);
    total += o.price * l.n;
  }
  return { total, stores: [...by.values()].sort((a, b) => b.names.length - a.names.length), none };
}

// ── «اشتريته قبل» (Fawaz 2026-12-23): every basket he marks as bought is kept on this device for good. ──

export type TripItem = { id: number; n: number; name: string; price?: number };
export type Trip = { date: string; items: TripItem[] };

const HKEY = 'awf-basket-history';
let trips: Trip[] = [];
try {
  if (typeof localStorage !== 'undefined') trips = JSON.parse(localStorage.getItem(HKEY) ?? '[]');
} catch { trips = []; }
const hListeners = new Set<(t: Trip[]) => void>();

/** Saves the basket as bought today, with each item's cheapest price at that moment, then empties it. */
export function saveTrip(lines: Line[]) {
  if (!lines.length) return;
  const items = lines.map((l) => ({ id: l.id, n: l.n, name: l.name, price: l.offers.length ? Math.min(...l.offers.map((o) => o.price)) : undefined }));
  const trip = { date: new Date().toISOString(), items };
  setTrips([trip, ...trips]);
  for (const f of tripSavers) f(trip);
  clearBasket();
}

function setTrips(next: Trip[]) {
  trips = next;
  try { localStorage.setItem(HKEY, JSON.stringify(trips)); } catch { /* private mode */ }
  for (const l of hListeners) l(trips);
}

/** Called with each newly bought basket (the account sync listens here). */
export const tripSavers = new Set<(t: Trip) => void>();

/** Joins trips kept in the account with the ones on this device; same moment means same trip. Returns those only on the device. */
export function mergeTrips(remote: Trip[]): Trip[] {
  const at = (d: string) => new Date(d).getTime();
  const have = new Set(trips.map((t) => at(t.date)));
  const remoteAt = new Set(remote.map((t) => at(t.date)));
  const onlyHere = trips.filter((t) => !remoteAt.has(at(t.date)));
  const add = remote.filter((t) => !have.has(at(t.date)));
  if (add.length) setTrips([...trips, ...add].sort((a, b) => at(b.date) - at(a.date)));
  return onlyHere;
}

export const getTrips = () => trips;

export function useTrips() {
  const [list, setList] = useState(trips);
  useEffect(() => {
    hListeners.add(setList);
    return () => { hListeners.delete(setList); };
  }, []);
  return list;
}

export type Bought = { id: number; name: string; times: number; lastDate: string; lastPrice?: number; usualN: number };

/** Everything bought before, most often first: how many times, when last, and the price paid then. */
export function boughtBefore(list: Trip[]): Bought[] {
  const by = new Map<number, Bought>();
  for (const t of list) {
    for (const it of t.items) {
      const b = by.get(it.id);
      if (!b) by.set(it.id, { id: it.id, name: it.name, times: 1, lastDate: t.date, lastPrice: it.price, usualN: it.n });
      else b.times += 1; // trips are newest first, so the first one seen is the last purchase
    }
  }
  return [...by.values()].sort((a, b) => b.times - a.times || b.lastDate.localeCompare(a.lastDate));
}

/** «عادةً تشتري»: items in at least half of the last 4 trips (and at least 2) that are not in the basket now. */
export function usualItems(list: Trip[], inBasket: number[]): Bought[] {
  const recent = list.slice(0, 4);
  if (recent.length < 2) return [];
  const need = Math.max(2, Math.ceil(recent.length / 2));
  return boughtBefore(recent).filter((b) => b.times >= need && !inBasket.includes(b.id));
}

// ── «سلة الأسبوع» (Fawaz 2026-12-23): a ready family basket of everyday products, shown with its cheapest store. ──
// Every product here is sold by 3 or more stores (checked 2026-12-23), the same list the price index uses.
export const FAMILY_BASKET: { id: number; n: number }[] = [
  { id: 8146, n: 1 }, { id: 8468, n: 2 }, { id: 8762, n: 1 }, { id: 30785, n: 2 }, { id: 247, n: 1 }, { id: 283, n: 1 },
  // Water, coffee and mayonnaise left the site (Fawaz 2026-12-25): sugar, oil, pasta and chicken instead, as in the price index.
  { id: 25156, n: 1 }, { id: 3896, n: 1 }, { id: 287, n: 2 }, { id: 609, n: 1 }, { id: 47093, n: 2 }, { id: 4194, n: 1 }, { id: 8472, n: 1 },
  { id: 51990, n: 1 }, { id: 35662, n: 1 }, { id: 1194, n: 1 },
];

export function addAllToBasket(list: { id: number; n: number }[]) {
  const next = [...items];
  for (const x of list) {
    const it = next.find((y) => y.id === x.id);
    if (it) it.n = Math.max(it.n, x.n); else next.push({ id: x.id, n: x.n });
  }
  save(next.map((x) => ({ ...x })));
}
