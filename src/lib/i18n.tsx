// Arabic first, English second (design v5). Arabic is right-to-left, English left-to-right; the choice is remembered.
// Usage: const { tr, lang } = useLang(); tr('العروض', 'Deals').
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

export type Lang = 'ar' | 'en';
const KEY = 'awf-lang';

const read = (): Lang => {
  try { return typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === 'en' ? 'en' : 'ar'; } catch { return 'ar'; }
};

// Set the direction before the first paint, so English pages don't flash right-to-left.
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const l = read();
  document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.lang = l;
}

type Ctx = { lang: Lang; setLang: (l: Lang) => void; tr: (ar: string, en: string) => string };
const LangCtx = createContext<Ctx>({ lang: 'ar', setLang: () => {}, tr: (ar) => ar });

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, set] = useState<Lang>(read);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    document.body.style.direction = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);
  const setLang = (l: Lang) => {
    try { localStorage.setItem(KEY, l); } catch { /* private mode */ }
    set(l);
  };
  return <LangCtx.Provider value={{ lang, setLang, tr: (ar, en) => (lang === 'en' ? en : ar) }}>{children}</LangCtx.Provider>;
}

export const useLang = () => useContext(LangCtx);

/** English names for departments, worlds and device groups; anything missing stays in Arabic. */
export const EN_NAMES: Record<string, string> = {
  basics: 'Everyday goods', devices: 'Devices & more',
  fresh: 'Fruit & vegetables', meat: 'Meat & poultry', seafood: 'Fish & seafood', dairy: 'Dairy & eggs', bakery: 'Bakery & breakfast',
  pantry: 'Pantry', drinks: 'Drinks', snacks: 'Snacks & sweets', frozen: 'Frozen', cleaning: 'Cleaning & home', care: 'Personal care',
  baby: 'Baby', men: 'Men', women: 'Women', kids: 'Kids', beauty: 'Perfume & beauty', health: 'Health & pharmacy',
  electronics: 'Electronics', gaming: 'Gaming', appliances: 'Home appliances', household: 'Home & kitchen', fashion: 'Clothing & shoes',
  toys: 'Toys', sports: 'Sports & outdoors', stationery: 'Stationery', auto: 'Cars', pets: 'Pets', perfumes: 'Perfumes',
  phones: 'Phones & tablets', computers: 'Laptops & computers', tv: 'TVs', consoles: 'Consoles', large: 'Large appliances',
  kitchenapp: 'Kitchen appliances', climate: 'Air conditioning', cleaningapp: 'Vacuums', shoes: 'Shoes',
  hot: 'Hot deals', hot2: 'More deals', coops: 'Co-ops', home: 'Home', cats: 'Categories', favs: 'My alerts',
};
export const nameIn = (lang: Lang, id: string, ar: string) => (lang === 'en' ? EN_NAMES[id] ?? ar : ar);
