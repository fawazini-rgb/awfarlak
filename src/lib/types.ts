export type Unit = 'kg' | 'L' | 'pc';
export type FreshnessClass = 'grocery' | 'durable';
export type Source = 'user' | 'web' | 'api' | 'store';

export type Store = {
  id: string;
  nameAr: string;
  kind: string;
  area: string;
  deliveryFee: number;
  minOrder?: number | null;
  website?: string | null;
  isCoop: boolean;
};

export type Product = {
  id: number;
  gtin?: string | null;
  modelNo?: string | null;
  nameAr: string;
  nameEn?: string | null;
  category: string;
  unit: Unit;
  freshnessClass: FreshnessClass;
  /** Browse group tags ("dept/group"), when loaded. */
  tags?: string[];
  /** Google Product Taxonomy path (ids from the top), once filed. */
  gptPath?: number[];
  /** Size key from the database ("…|1.8Lx2"), used by the size filter. */
  matchKey?: string | null;
};

/** One store's current price for a product, as stored. */
export type Offer = {
  listingId: number;
  store: Store;
  url?: string | null;
  qty: number;
  packCount: number;
  price: number;
  wasPrice?: number | null;
  deal?: 'b1g1' | null;
  inStock: boolean;
  source: Source;
  observedAt: string; // ISO
  verified: boolean;
  shareholderPrice?: number | null;
  avg30?: number | null; // 30-day average shelf price for this listing
  rating?: number | null;
  ratingCount: number;
  /** Offers from an Instagram/TikTok post (Fawaz 2026-12-26): start day stated in the post, end day, day posted. */
  validFrom?: string | null;
  validUntil?: string | null;
  postedOn?: string | null;
};

export type Prefs = {
  area: string;
  includeDelivery: boolean;
  coopIds: string[];
  showStale: boolean;
};

export const DEFAULT_PREFS: Prefs = {
  area: 'الجهراء',
  includeDelivery: false,
  coopIds: [],
  showStale: false,
};
