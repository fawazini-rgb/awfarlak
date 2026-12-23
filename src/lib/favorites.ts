// Favourites kept on this device (no sign-in needed). Price-drop alerts will build on this list.
import { useEffect, useState } from 'react';

const KEY = 'awf-favs';
let favs: number[] = [];
try {
  if (typeof localStorage !== 'undefined') favs = JSON.parse(localStorage.getItem(KEY) ?? '[]');
} catch { favs = []; }
const listeners = new Set<(f: number[]) => void>();

export function toggleFavorite(id: number) {
  favs = favs.includes(id) ? favs.filter((x) => x !== id) : [id, ...favs];
  try { localStorage.setItem(KEY, JSON.stringify(favs)); } catch { /* private mode */ }
  for (const l of listeners) l(favs);
}

export function useFavorites() {
  const [list, setList] = useState(favs);
  useEffect(() => {
    listeners.add(setList);
    return () => { listeners.delete(setList); };
  }, []);
  return list;
}

export const getFavorites = () => favs;
/** Replaces the list (the account sync uses this after joining device and account favourites). */
export function setFavorites(next: number[]) {
  favs = [...new Set(next)];
  try { localStorage.setItem(KEY, JSON.stringify(favs)); } catch { /* private mode */ }
  for (const l of listeners) l(favs);
}
export function onFavorites(f: (list: number[]) => void) { listeners.add(f); return () => { listeners.delete(f); }; }
