// Favourites and price-drop alerts.
// Signed in: kept in the customer's account (the existing price_alerts table: one row per product;
// active = alert on, target = lowest price when they subscribed). Signed out: kept on this device,
// and moved into the account at the next sign-in.
import { useEffect, useState } from 'react';

import { supabase } from './supabase';

export type Watch = { alert: boolean; target?: number };
type Watches = Record<number, Watch>;

const KEY = 'awf-watch';
const OLD_KEY = 'awf-favs'; // first preview: a plain list of ids
let watches: Watches = {};
let userId: string | null = null;

try {
  if (typeof localStorage !== 'undefined') {
    watches = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    for (const id of JSON.parse(localStorage.getItem(OLD_KEY) ?? '[]') as number[]) watches[id] ??= { alert: false };
  }
} catch { watches = {}; }

const listeners = new Set<(w: Watches) => void>();
function publish(next: Watches) {
  watches = next;
  if (!userId) try { localStorage.setItem(KEY, JSON.stringify(watches)); } catch { /* private mode */ }
  for (const l of listeners) l(watches);
}

/** Called by the auth provider when the session changes. */
export async function syncWatches(uid: string | null) {
  if (uid === userId) return;
  userId = uid;
  if (!uid || !supabase) {
    try { publish(JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { publish({}); }
    return;
  }
  // Move what this device saved into the account, then read the account.
  const local = Object.entries(watches);
  if (local.length) {
    await supabase.from('price_alerts').upsert(local.map(([id, w]) => ({ user_id: uid, product_id: Number(id), active: w.alert, target: w.target ?? 0.001 })), { onConflict: 'user_id,product_id', ignoreDuplicates: true });
    try { localStorage.removeItem(KEY); localStorage.removeItem(OLD_KEY); } catch { /* ignore */ }
  }
  const { data } = await supabase.from('price_alerts').select('product_id,active,target').eq('user_id', uid);
  publish(Object.fromEntries((data ?? []).map((r) => [r.product_id, { alert: r.active, target: Number(r.target) > 0.001 ? Number(r.target) : undefined }])));
}

async function save(id: number, w: Watch | null) {
  const next = { ...watches };
  if (w) next[id] = w; else delete next[id];
  publish(next);
  if (!userId || !supabase) return;
  if (w) await supabase.from('price_alerts').upsert({ user_id: userId, product_id: id, active: w.alert, target: w.target ?? 0.001 }, { onConflict: 'user_id,product_id' });
  else await supabase.from('price_alerts').delete().eq('user_id', userId).eq('product_id', id);
}

/** Heart: add to or remove from favourites (removing also stops its alert). */
export function toggleFavorite(id: number) {
  return save(id, watches[id] ? null : { alert: false });
}

/** Bell: alert when the lowest price falls below `price` (today's lowest). Turning it on also saves the product. */
export function toggleAlert(id: number, price?: number) {
  const w = watches[id];
  return save(id, w?.alert ? { alert: false, target: w.target } : { alert: true, target: price ?? w?.target });
}

export function useWatches() {
  const [w, setW] = useState(watches);
  useEffect(() => {
    listeners.add(setW);
    setW(watches);
    return () => { listeners.delete(setW); };
  }, []);
  return w;
}

/** Saved product ids, newest first. */
export function useFavorites() {
  const w = useWatches();
  return Object.keys(w).map(Number).reverse();
}

export const getFavorites = () => Object.keys(watches).map(Number);
/** Adds favourites joined from the account state (alerts keep their own settings). */
export function setFavorites(next: number[]) {
  const w = { ...watches };
  for (const id of next) w[id] ??= { alert: false };
  publish(w);
}
export function onFavorites(f: (list: number[]) => void) {
  const l = (w: Watches) => f(Object.keys(w).map(Number));
  listeners.add(l);
  return () => { listeners.delete(l); };
}
