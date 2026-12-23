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

export function useBasket() {
  const [list, setList] = useState(items);
  useEffect(() => {
    listeners.add(setList);
    return () => { listeners.delete(setList); };
  }, []);
  return list;
}

/** One store's offer for one basket line: the price for one, and the size it is for. */
export type LineOffer = { storeId: string; storeName: string; price: number; size: string; url?: string | null };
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
