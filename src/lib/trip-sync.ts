// Keeps «اشتريته قبل» in the user's account as well as on the device, so it is never lost (Fawaz 2026-12-23).
import { useEffect, useState } from 'react';

import { useAuth } from './auth';
import { mergeTrips, tripSavers, type Trip } from './basket';
import { supabase } from './supabase';

const row = (t: Trip) => ({ bought_at: t.date, items: t.items });

/** Signed in: pulls the account's trips, pushes the device-only ones, and saves each new trip to the account. */
export function useTripSync(): 'device' | 'account' | 'syncing' {
  const { session } = useAuth();
  const [state, setState] = useState<'device' | 'account' | 'syncing'>('device');
  const uid = session?.user.id;

  useEffect(() => {
    if (!supabase || !uid) { setState('device'); return; }
    let live = true;
    setState('syncing');
    (async () => {
      const { data, error } = await supabase!.from('basket_trips').select('bought_at,items').order('bought_at', { ascending: false });
      if (error) throw error;
      const onlyHere = mergeTrips((data ?? []).map((r) => ({ date: r.bought_at as string, items: r.items as Trip['items'] })));
      if (onlyHere.length) {
        const { error: e2 } = await supabase!.from('basket_trips').upsert(onlyHere.map(row), { onConflict: 'user_id,bought_at' });
        if (e2) throw e2;
      }
      if (live) setState('account');
    })().catch(() => live && setState('device'));
    const save = (t: Trip) => { supabase!.from('basket_trips').upsert([row(t)], { onConflict: 'user_id,bought_at' }).then(() => {}); };
    tripSavers.add(save);
    return () => { live = false; tripSavers.delete(save); };
  }, [uid]);

  return state;
}
