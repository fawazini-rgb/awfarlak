// Price-drop alerts on this device (fixed rule 6): which products are followed, and this browser's permission to
// notify. The list lives in the database (0061), under the account when signed in; the copy here is only for speed.
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import type { Drop } from './alerts-rule';
import { getFavorites, onFavorites, setFavorites } from './favorites';
import { supabase } from './supabase';

export type PushState = 'on' | 'off' | 'denied' | 'install' | 'unsupported';
type State = { ids: number[]; drops: Record<number, Drop>; push: PushState };

const web = Platform.OS === 'web' && typeof window !== 'undefined';
/** The phone apps are not published yet; alerts work on the web site and its home-screen icon. */
export const alertsAvailable = web && !!supabase;
const KEY = 'awf-alerts', DEVICE = 'awf-device';
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

let device: string | null = null;
/** A random id for this browser. The home-screen icon takes over the id of the browser it was added from. */
function deviceId(): string {
  if (device) return device;
  const saved = read(DEVICE), handed = new URLSearchParams(window.location.search).get('d');
  device = saved && UUID.test(saved) ? saved : handed && UUID.test(handed) && installed() ? handed : newId();
  write(DEVICE, device);
  return device;
}
function newId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const installed = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const appleTouch = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

function permission(): PushState {
  if (!web) return 'unsupported';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return appleTouch() && !installed() ? 'install' : 'unsupported';
  return Notification.permission === 'denied' ? 'denied' : 'off'; // "on" only once this browser has a saved address
}

let state: State = { ids: [], drops: {}, push: permission() };
if (web) try { state = { ...state, ids: JSON.parse(read(KEY) ?? '[]') }; } catch { /* starts empty */ }
const listeners = new Set<(s: State) => void>();
function publish(next: Partial<State>) {
  state = { ...state, ...next };
  if (next.ids) write(KEY, JSON.stringify(state.ids));
  for (const l of listeners) l(state);
}
export function useAlerts(): State {
  const [s, setS] = useState(state);
  useEffect(() => {
    listeners.add(setS);
    setS(state);
    return () => { listeners.delete(setS); };
  }, []);
  return s;
}

async function subscription(): Promise<PushSubscription | null> {
  if (permission() !== 'off' || Notification.permission !== 'granted') return null;
  const reg = await navigator.serviceWorker.getRegistration('/');
  return (await reg?.pushManager.getSubscription()) ?? null;
}

/** One request at a time, in the order pressed, so an older answer never overwrites a newer press. */
let queue: Promise<unknown> = Promise.resolve();
function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const p = queue.then(job, job);
  queue = p.catch(() => {});
  return p;
}

type Synced = { key: string | null; watches: { id: number; drop: Drop | null }[] };
const sync = (sub: PushSubscription | null): Promise<Synced> => inTurn(async () => {
  const { data, error } = await supabase!.rpc('sync_watches', { p_device: deviceId(), p_sub: sub?.toJSON() ?? null });
  if (error) throw error;
  const s = data as Synced;
  const ids = s.watches.map((w) => w.id);
  const missing = ids.filter((id) => !getFavorites().includes(id));
  if (missing.length) setFavorites([...missing, ...getFavorites()]);
  publish({ ids, drops: Object.fromEntries(s.watches.filter((w) => w.drop).map((w) => [w.id, w.drop!])), push: sub ? 'on' : permission() });
  return s;
});

/** On opening the site and on sign-in or sign-out. A visitor who follows nothing costs no request. */
export async function syncAlerts(signedIn: boolean): Promise<void> {
  if (!alertsAvailable) return;
  addIcon();
  try {
    const sub = await subscription();
    const adopted = !read(DEVICE) && new URLSearchParams(window.location.search).has('d');
    if (signedIn || sub || state.ids.length || adopted) await sync(sub);
  } catch { /* the next opening tries again */ }
}

/** Follows or unfollows a product. Following also keeps it in the favourites. Throws when it could not be saved. */
export async function setAlert(id: number, on: boolean): Promise<void> {
  const before = state.ids;
  if (on === before.includes(id)) return;
  publish({ ids: on ? [id, ...before] : before.filter((x) => x !== id) });
  const { error } = await inTurn(async () => supabase!.rpc('set_watch', { p_device: deviceId(), p_product: id, p_on: on }));
  const others = state.ids.filter((x) => x !== id);
  publish({ ids: on !== !!error ? [id, ...others] : others }); // an answer to an earlier request may have come in between
  if (error) throw error;
  if (on && !getFavorites().includes(id)) setFavorites([id, ...getFavorites()]);
}
// Taking a product out of the favourites stops its alert.
if (alertsAvailable) {
  let favs = getFavorites();
  onFavorites((list) => {
    const gone = favs.filter((id) => !list.includes(id) && state.ids.includes(id));
    favs = list;
    for (const id of gone) setAlert(id, false).catch(() => {});
  });
}

const keyBytes = (k: string) => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), (ch) => ch.charCodeAt(0));

/** Asks for permission and saves this browser's address. Call it straight from a press: browsers refuse otherwise. */
export async function enablePush(): Promise<PushState> {
  if (permission() !== 'off') { publish({ push: permission() }); return state.push; }
  const answer = await Notification.requestPermission();
  if (answer !== 'granted') { publish({ push: permission() }); return state.push; }
  await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const { key } = await sync(null);
    if (!key) throw new Error('no key yet');
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
  }
  await sync(sub);
  return state.push;
}

/** The home-screen icon's details, with this browser's view key and device id in its first address (api/manifest.ts). */
function addIcon() {
  if (document.querySelector('link[rel="manifest"]')) return;
  const q = new URLSearchParams();
  const k = document.cookie.match(/(?:^|; )awf_k=([^;]+)/)?.[1];
  if (k) q.set('k', decodeURIComponent(k));
  if (appleTouch() && !installed()) q.set('d', deviceId());
  const add = (tag: string, attrs: Record<string, string>) => document.head.appendChild(Object.assign(document.createElement(tag), attrs));
  add('link', { rel: 'manifest', href: `/api/manifest?${q}` });
  add('link', { rel: 'apple-touch-icon', href: '/icons/icon-180.png' });
  add('meta', { name: 'apple-mobile-web-app-title', content: 'أوفر لكم' });
}
