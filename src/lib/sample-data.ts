/** Sample data used until Supabase is connected. Not real prices. */
import type { Offer, Product, Store } from './types';

export const STORES: Store[] = [
  { id: 'coop-jahra', nameAr: 'جمعية الجهراء', kind: 'جمعية', area: 'الجهراء', deliveryFee: 0, isCoop: true },
  { id: 'coop-oyoun', nameAr: 'جمعية العيون', kind: 'جمعية', area: 'الجهراء', deliveryFee: 0, isCoop: true },
  { id: 'nader', nameAr: 'سوق النادر', kind: 'سوق', area: 'الجهراء', deliveryFee: 0, website: 'https://www.al-nader.com/ar/shop', isCoop: false },
  { id: 'sultan', nameAr: 'مركز سلطان', kind: 'سوبرماركت', area: 'الكويت كلها', deliveryFee: 0, isCoop: false },
  { id: 'lulu', nameAr: 'لولو', kind: 'هايبر', area: 'الكويت كلها', deliveryFee: 0.5, website: 'https://gcc.luluhypermarket.com/en-kw', isCoop: false },
  { id: 'carrefour', nameAr: 'كارفور', kind: 'هايبر', area: 'الكويت كلها', deliveryFee: 0.75, website: 'https://www.carrefourkuwait.com', isCoop: false },
  { id: 'talabat', nameAr: 'طلبات مارت', kind: 'توصيل', area: 'الكويت كلها', deliveryFee: 0.25, minOrder: 3, website: 'https://www.talabat.com/kuwait', isCoop: false },
  { id: 'ananinja', nameAr: 'أنا نينجا', kind: 'توصيل', area: 'الكويت كلها', deliveryFee: 0, website: 'https://ananinja.com/kw', isCoop: false },
  { id: 'maqadhe', nameAr: 'مقاضي', kind: 'أونلاين', area: 'الكويت كلها', deliveryFee: 0.5, website: 'https://maqadhe.com', isCoop: false },
  { id: 'sheeel', nameAr: 'شيل', kind: 'عروض', area: 'الكويت كلها', deliveryFee: 1, minOrder: 5, website: 'https://www.sheeel.com', isCoop: false },
];

export const PRODUCTS: Product[] = [
  { id: 1, gtin: '6281007000013', nameAr: 'حليب كامل الدسم', nameEn: 'Full cream milk', category: 'ألبان', unit: 'L', freshnessClass: 'grocery' },
  { id: 2, gtin: '6281100230011', nameAr: 'أرز بسمتي', nameEn: 'Basmati rice', category: 'مواد غذائية', unit: 'kg', freshnessClass: 'grocery' },
  { id: 3, gtin: '6291003045678', nameAr: 'ماء معدني', nameEn: 'Mineral water', category: 'مشروبات', unit: 'L', freshnessClass: 'grocery' },
  { id: 4, gtin: '6281031250040', nameAr: 'دجاج مجمد', nameEn: 'Frozen chicken', category: 'لحوم', unit: 'kg', freshnessClass: 'grocery' },
  { id: 5, gtin: '6281006112233', nameAr: 'مناديل وجه', nameEn: 'Facial tissues', category: 'منظفات وعناية', unit: 'pc', freshnessClass: 'grocery' },
  { id: 6, modelNo: 'HP65', nameAr: 'سماعات لاسلكية بإلغاء الضوضاء', nameEn: 'Noise cancelling headphones', category: 'إلكترونيات', unit: 'pc', freshnessClass: 'durable' },
  { id: 7, modelNo: 'AF55', nameAr: 'قلاية هوائية ٥.٥ لتر', nameEn: 'Air fryer', category: 'منزل وأدوات', unit: 'pc', freshnessClass: 'durable' },
];

const s = (id: string) => STORES.find((x) => x.id === id)!;
const hAgo = (h: number) => new Date(Date.now() - h * 36e5).toISOString();
let lid = 1;
type Row = [store: string, price: number, qty: number, pack: number, src: Offer['source'], hours: number, rating: number | null, n: number, extra?: Partial<Offer>];
const mk = (rows: Row[]): Offer[] =>
  rows.map(([st, price, qty, pack, src, h, rating, n, extra]) => ({
    listingId: lid++, store: s(st), url: s(st).website, qty, packCount: pack, price, inStock: true,
    source: src, observedAt: hAgo(h), verified: false, rating, ratingCount: n, avg30: price * 1.06, ...extra,
  }));

export const OFFERS: Record<number, Offer[]> = {
  1: mk([
    ['coop-jahra', 0.85, 2, 1, 'user', 20, 4.6, 31, { shareholderPrice: 0.8, verified: true }],
    ['coop-oyoun', 0.875, 2, 1, 'user', 90, 4.6, 31],
    ['nader', 0.825, 2, 1, 'web', 5, 4.4, 12],
    ['lulu', 2.45, 2, 3, 'web', 4, 4.6, 210, { wasPrice: 2.95 }],
    ['carrefour', 0.9, 2, 1, 'web', 3, 4.5, 180],
    ['talabat', 0.95, 2, 1, 'api', 2, 4.6, 95],
  ]),
  2: mk([
    ['coop-jahra', 6.25, 10, 1, 'user', 30, 4.3, 18, { verified: true }],
    ['nader', 5.95, 10, 1, 'web', 6, 4.1, 9],
    ['sultan', 6.5, 10, 1, 'user', 50, 4.5, 22],
    ['lulu', 5.99, 10, 1, 'web', 4, 4.4, 320],
    ['carrefour', 3.45, 5, 1, 'web', 3, 4.2, 150, { wasPrice: 4.2, avg30: 3.3 }],
    ['talabat', 6.75, 10, 1, 'api', 2, 4.3, 60, { inStock: false }],
  ]),
  3: mk([
    ['coop-jahra', 1.15, 0.33, 24, 'user', 10, 4.2, 40],
    ['coop-oyoun', 1.1, 0.33, 24, 'user', 400, 4.2, 40],
    ['lulu', 1.25, 0.33, 24, 'web', 4, 4.0, 90],
    ['carrefour', 1.1, 0.33, 24, 'web', 3, 4.1, 70, { deal: 'b1g1' }],
    ['ananinja', 1.3, 0.33, 24, 'web', 5, 4.0, 15],
    ['maqadhe', 2.9, 0.33, 48, 'web', 8, 3.9, 7],
  ]),
  4: mk([
    ['coop-jahra', 1.45, 1, 1, 'user', 15, 4.4, 25],
    ['coop-oyoun', 1.4, 1, 1, 'user', 30, 4.4, 25, { shareholderPrice: 1.35 }],
    ['nader', 3.99, 1, 3, 'web', 6, 4.3, 14],
    ['lulu', 1.5, 1, 1, 'web', 4, 4.2, 200],
    ['talabat', 1.65, 1, 1, 'api', 2, 4.3, 80],
  ]),
  5: mk([
    ['coop-jahra', 1.25, 1, 5, 'user', 40, 4.5, 12],
    ['lulu', 1.19, 1, 5, 'web', 4, 4.4, 88],
    ['carrefour', 1.35, 1, 5, 'web', 3, 4.3, 60, { wasPrice: 1.95, avg30: 1.3 }],
    ['sheeel', 3.9, 1, 20, 'web', 12, 4.2, 30],
    ['ananinja', 1.29, 1, 5, 'web', 5, 4.1, 9],
  ]),
  6: mk([
    ['lulu', 66, 1, 1, 'web', 6, 4.4, 140],
    ['carrefour', 63.9, 1, 1, 'web', 5, 4.5, 98],
    ['sheeel', 59.9, 1, 1, 'web', 20, 4.0, 22, { wasPrice: 89.9, avg30: 58.5 }],
    ['sultan', 68.5, 1, 1, 'user', 100, null, 0],
  ]),
  7: mk([
    ['lulu', 26.5, 1, 1, 'web', 6, 4.6, 310],
    ['carrefour', 28.75, 1, 1, 'web', 5, 4.5, 240],
    ['sheeel', 24.9, 1, 1, 'web', 30, null, 0],
    ['ananinja', 27.5, 1, 1, 'web', 9, 4.2, 18],
  ]),
};
