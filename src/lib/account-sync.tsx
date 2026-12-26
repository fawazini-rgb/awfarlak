// Keeps everything a signed-in user sets in their account (Fawaz 2026-12-23): preferences, favourites and the current basket.
// On sign-in the account and the device are joined (favourites and basket items from both; the account's preferences win),
// then every change is saved to the account a moment later. Past purchases sync separately (trip-sync.ts).
import { useEffect, useRef } from 'react';

import { syncAlerts } from './alerts';
import { useAuth } from './auth';
import { getBasket, onBasket, setBasket, type BasketItem } from './basket';
import { getFavorites, onFavorites, setFavorites } from './favorites';
import { usePrefs } from './prefs';
import { supabase } from './supabase';
import { useTripSync } from './trip-sync';
import type { Prefs } from './types';

type State = { prefs?: Partial<Prefs>; favorites?: number[]; basket?: BasketItem[] };

export function AccountSync() {
  const { session, ready: authReady } = useAuth();
  const { prefs, setPrefs } = usePrefs();
  const uid = session?.user.id;
  const ready = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  useTripSync(); // past purchases follow the account everywhere, not only on the basket page

  // Price-drop alerts: after the page's own reads (fixed rule 4), and again when the account changes.
  useEffect(() => {
    if (!authReady) return;
    const t = setTimeout(() => syncAlerts(!!uid), 2500);
    return () => clearTimeout(t);
  }, [uid, authReady]);

  const push = () => {
    if (!supabase || !uid || !ready.current) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const data: State = { prefs: prefsRef.current, favorites: getFavorites(), basket: getBasket() };
      supabase!.from('user_state').upsert({ user_id: uid, data, updated_at: new Date().toISOString() }).then(() => {});
    }, 1500);
  };

  // Join on sign-in.
  useEffect(() => {
    ready.current = false;
    if (!supabase || !uid) return;
    let live = true;
    supabase.from('user_state').select('data').eq('user_id', uid).maybeSingle().then(({ data, error }) => {
      if (!live || error) return;
      const s = (data?.data ?? {}) as State;
      if (s.prefs) setPrefs(s.prefs);
      if (s.favorites?.length) setFavorites([...getFavorites(), ...s.favorites]);
      if (s.basket?.length) {
        const here = getBasket();
        const joined = [...here, ...s.basket.filter((b) => !here.some((h) => h.id === b.id))];
        setBasket(joined);
      }
      ready.current = true;
      push();
    });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  // Save every change afterwards.
  useEffect(() => {
    const a = onFavorites(push);
    const b = onBasket(push);
    return () => { a(); b(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);
  useEffect(() => { push(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [prefs]);

  return null;
}
