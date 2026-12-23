import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { DEFAULT_PREFS, type Prefs } from './types';

const KEY = 'awfarlak.prefs';
export const GOVERNORATES = ['العاصمة', 'حولي', 'الفروانية', 'الأحمدي', 'الجهراء', 'مبارك الكبير'];
const Ctx = createContext<{ prefs: Prefs; setPrefs: (p: Partial<Prefs>) => void }>({
  prefs: DEFAULT_PREFS,
  setPrefs: () => {},
});

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, set] = useState<Prefs>(DEFAULT_PREFS);
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (!v) return;
        const p = { ...DEFAULT_PREFS, ...JSON.parse(v) };
        // Areas are the six governorates now; older choices fall back to the default (الجهراء).
        if (!GOVERNORATES.includes(p.area)) p.area = DEFAULT_PREFS.area;
        set(p);
      })
      .catch(() => {});
  }, []);
  const setPrefs = (p: Partial<Prefs>) =>
    set((cur) => {
      const next = { ...cur, ...p };
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  return <Ctx.Provider value={{ prefs, setPrefs }}>{children}</Ctx.Provider>;
}

export const usePrefs = () => useContext(Ctx);
