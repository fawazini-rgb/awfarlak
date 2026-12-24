import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { fromSnapshot } from './snapshot';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

// Speed (fixed rule 4): on the live web site, reads of public catalogue tables go through our own /api/rest,
// which Vercel's CDN caches near the visitor (api/rest.ts). Writes, RPCs, sign-in and private tables
// (user_state, basket_trips...) still go straight to Supabase.
const CACHED = /\/rest\/v1\/(products|listings|latest_prices|listing_avg30|product_cards_fast|product_compare_fast|product_rating_summary|stores|store_counts_fast|store_cards_fast|dialect_terms|gpt_categories)\?/;
const viaCdn: typeof fetch = (input, init) => {
  const u = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const method = (init?.method ?? (typeof input === 'object' && 'method' in input ? input.method : 'GET')).toUpperCase();
  const m = u.match(CACHED);
  if (m && (method === 'GET' || method === 'HEAD') && typeof window !== 'undefined' && /(^|\.)awfrlkom\.com$/.test(window.location.hostname)) {
    const rest = u.slice(u.indexOf('?'));
    const headers = new Headers(init?.headers);
    headers.delete('authorization');
    headers.delete('apikey');
    const local = `/api/rest/${m[1]}${rest}`;
    const plain = !headers.get('prefer') && /application\/json|^\*\/\*$|^$/.test(headers.get('accept') ?? '');
    // If the cache path ever fails, the same read goes straight to Supabase, so the page still works.
    return (plain ? fromSnapshot(local) : Promise.resolve(null))
      .then((hit) => hit ?? fetch(local, { ...init, headers }))
      .then((r) => (r.ok ? r : fetch(input, init)))
      .catch(() => fetch(input, init));
  }
  return fetch(input, init);
};

/** null until the project's URL and anon key are set in .env. The app then runs on sample data. */
export const supabase: SupabaseClient | null =
  url && anonKey
    ? createClient(url, anonKey, {
        global: { fetch: Platform.OS === 'web' ? viaCdn : undefined },
        auth: {
          storage: Platform.OS === 'web' && typeof window === 'undefined' ? undefined : AsyncStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: Platform.OS === 'web',
          flowType: 'pkce',
        },
      })
    : null;
