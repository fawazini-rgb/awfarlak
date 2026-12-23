import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { syncWatches } from './favorites';
import { supabase } from './supabase';

WebBrowser.maybeCompleteAuthSession();

type Auth = {
  session: Session | null;
  ready: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string) => Promise<void>;
  verifyEmailCode: (email: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
};

const Ctx = createContext<Auth>({
  session: null,
  ready: false,
  signInWithGoogle: async () => {},
  signInWithEmail: async () => {},
  verifyEmailCode: async () => {},
  signOut: async () => {},
  deleteAccount: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // Favourites and alerts follow the account once signed in.
  useEffect(() => {
    if (ready) syncWatches(session?.user.id ?? null).catch(() => {});
  }, [ready, session?.user.id]);

  async function signInWithGoogle() {
    if (!supabase) throw new Error('not configured');
    if (Platform.OS === 'web') {
      // Full-page redirect; the client picks the session up from the URL on return.
      await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.href } });
      return;
    }
    const redirectTo = Linking.createURL('auth-callback');
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo, skipBrowserRedirect: true },
    });
    if (error || !data.url) throw error ?? new Error('no url');
    const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (res.type === 'success') {
      const code = new URL(res.url).searchParams.get('code');
      if (code) await supabase.auth.exchangeCodeForSession(code);
    }
  }

  /** Email sign-in: Supabase sends a link (and, if the email template shows it, a 6-digit code). No password. */
  async function signInWithEmail(email: string) {
    if (!supabase) throw new Error('not configured');
    const redirect = Platform.OS === 'web' ? window.location.origin + window.location.pathname : Linking.createURL('auth-callback');
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirect } });
    if (error) throw error;
  }

  async function verifyEmailCode(email: string, code: string) {
    if (!supabase) throw new Error('not configured');
    const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
    if (error) throw error;
  }

  async function signOut() {
    await supabase?.auth.signOut();
  }

  /** Apple requires in-app deletion. Prices the user added stay, without their name. */
  async function deleteAccount() {
    if (!supabase) return;
    const { error } = await supabase.rpc('delete_my_account');
    if (error) throw error;
    await supabase.auth.signOut();
  }

  return <Ctx.Provider value={{ session, ready, signInWithGoogle, signInWithEmail, verifyEmailCode, signOut, deleteAccount }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
