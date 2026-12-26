import type { FreshnessClass, Offer, Prefs, Unit } from './types';

export const UNIT_AR: Record<Unit, string> = { kg: 'كيلو', L: 'لتر', pc: 'حبة' };

/** Liquids are compared per container (bottle, can, gallon), not per litre: Fawaz's choice, 2026-12-20. */
export const perContainer = (unit: Unit) => unit === 'L';
/** "لكل كيلو" / "لكل حبة", or "للعلبة" for liquids. */
export const perLabel = (unit: Unit) => (perContainer(unit) ? 'للعلبة' : `لكل ${UNIT_AR[unit]}`);

/** Days until a price needs confirming, and until it leaves the comparison. */
export const FRESHNESS: Record<FreshnessClass, { staleDays: number; goneDays: number }> = {
  grocery: { staleDays: 3, goneDays: 14 },
  durable: { staleDays: 7, goneDays: 30 },
};

export type Age = 'fresh' | 'stale' | 'gone';

export type Evaluated = Offer & {
  paid: number; // price the user pays for the listing (shareholder price if it applies)
  delivery: number;
  final: number; // paid + delivery
  totalQty: number; // in product unit, free items included
  unitPrice: number; // final / totalQty, or per container for liquids
  unitPriceNoDeal: number | null; // for 1+1: unit price if the free item is ignored
  fakeDeal: boolean;
  usedShareholder: boolean;
  age: Age;
  hoursAgo: number;
};

export const kwd = (v: number) => `${v.toFixed(3)} د.ك`;

export function ageOf(observedAt: string, cls: FreshnessClass, now = Date.now()): { age: Age; hoursAgo: number } {
  const hoursAgo = Math.max(0, (now - new Date(observedAt).getTime()) / 36e5);
  const f = FRESHNESS[cls];
  const age: Age = hoursAgo > f.goneDays * 24 ? 'gone' : hoursAgo > f.staleDays * 24 ? 'stale' : 'fresh';
  return { age, hoursAgo };
}

export function agoText(hours: number): string {
  if (hours < 1) return 'الحين';
  if (hours < 24) return `قبل ${Math.round(hours)} ساعة`;
  return `قبل ${Math.round(hours / 24)} يوم`;
}

export function evaluate(o: Offer, cls: FreshnessClass, prefs: Prefs, now = Date.now(), unit?: Unit): Evaluated {
  // Delivery fees and co-op shareholder prices are not part of the site any more (Fawaz 2026-12-23): the shelf price only.
  const usedShareholder = false;
  const paid = o.price;
  const delivery = 0;
  const final = paid + delivery;
  const items = o.deal === 'b1g1' ? o.packCount * 2 : o.packCount;
  const totalQty = o.qty * items;
  const box = unit != null && perContainer(unit); // liquids: price per container
  const unitPrice = box ? final / items : final / totalQty;
  const unitPriceNoDeal = o.deal === 'b1g1' ? final / (box ? o.packCount : o.qty * o.packCount) : null;
  // A deal is fake when the "discounted" unit price is not below the 30-day average.
  const avgUnit = o.avg30 != null ? (o.avg30 + delivery) / (box ? o.packCount : o.qty * o.packCount) : null;
  const fakeDeal = !!(o.wasPrice || o.deal) && avgUnit != null && unitPrice >= avgUnit * 0.995;
  const { age, hoursAgo } = ageOf(o.observedAt, cls, now);
  return { ...o, paid, delivery, final, totalQty, unitPrice, unitPriceNoDeal, fakeDeal, usedShareholder, age, hoursAgo };
}

/**
 * Leaves out offers whose unit price is over 3x from the others: a size read wrongly or a carton joined to a
 * single piece. Same rule as product_compare (0052).
 */
export function dropOutliers<T extends { unitPrice: number; qty?: number; packCount?: number }>(list: T[], produce = false): T[] {
  if (list.length < 2) return list;
  const sorted = list.map((e) => e.unitPrice).sort((a, b) => a - b);
  const [lo, hi] = [sorted[0], sorted[sorted.length - 1]];
  if (hi <= lo * 3) return list;
  // Fruit and vegetables sold by the kilo: grapes at 1.760 and 5.495 are both real, so the cheap one stays (0060).
  if (produce && list.every((e) => e.qty === 1 && e.packCount === 1)) return list;
  if (list.length === 2) {
    // The same single size at both stores (250 ml at 0.165 and 4.200): the dear one is a carton. Otherwise the
    // cheap one is the doubtful one (a can joined to a carton).
    const single = list.every((e) => e.packCount === 1 && e.qty !== 1 && e.qty === list[0].qty);
    return list.filter((e) => e.unitPrice === (single ? lo : hi));
  }
  const mid = sorted[Math.floor(sorted.length / 2)];
  return list.filter((e) => e.unitPrice >= mid / 3 && e.unitPrice <= mid * 3);
}

/**
 * Nearly the same shelf price everywhere (within 1.5x) but unit prices over 3x apart: one store's size was read
 * wrongly (Al-Nader's 2.25 L Pepsi as 0.002 L), so all are compared as the same pack, the middle size.
 */
export function alignSamePack(offers: Offer[]): Offer[] {
  if (offers.length < 2) return offers;
  const prices = offers.map((o) => o.price), units = offers.map((o) => o.price / (o.qty * o.packCount));
  if (Math.max(...prices) > 1.5 * Math.min(...prices) || Math.max(...units) <= 3 * Math.min(...units)) return offers;
  const bySize = [...offers].sort((a, b) => a.qty * a.packCount - b.qty * b.packCount);
  const { qty, packCount } = bySize[Math.floor(bySize.length / 2)];
  return offers.map((o) => ({ ...o, qty, packCount }));
}

/**
 * Some stores (Drops) give no count in the name, so a pack of 70 wipes is stored as "1 piece".
 * Compared per piece with a store that does give the count, the same pack then looks 70x dearer,
 * and the honest offer gets hidden as an outlier. When a "1 piece" offer costs about the same as a
 * counted pack (within 2x), it is the same pack: use that count.
 */
export function alignUnknownCounts(offers: Offer[], unit?: Unit): Offer[] {
  if (unit && unit !== 'pc') return offers;
  const counted = offers.filter((o) => o.qty === 1 && o.packCount > 1);
  if (!counted.length) return offers;
  return offers.map((o) => {
    if (!(o.qty === 1 && o.packCount === 1)) return o;
    const match = counted.find((c) => o.price <= c.price * 2 && o.price >= c.price / 2);
    return match ? { ...o, packCount: match.packCount } : o;
  });
}

/** Sort: in stock, fresh, cheapest unit price, then the user's own area first. */
export function compare(offers: Offer[], cls: FreshnessClass, prefs: Prefs, now = Date.now(), unit?: Unit, gptPath?: number[] | null): Evaluated[] {
  const produce = unit === 'kg' && !!gptPath?.includes(430); // Google: Fruits & Vegetables
  return dropOutliers(alignSamePack(alignUnknownCounts(offers, unit)).map((o) => evaluate(o, cls, prefs, now, unit)), produce)
    .filter((e) => e.age !== 'gone' || prefs.showStale)
    .sort(
      (a, b) =>
        Number(!a.inStock) - Number(!b.inStock) ||
        Number(a.age !== 'fresh') - Number(b.age !== 'fresh') ||
        a.unitPrice - b.unitPrice ||
        Number(b.store.area === prefs.area) - Number(a.store.area === prefs.area),
    );
}

export const isLive = (e: Evaluated) => e.inStock && e.age === 'fresh';

export function qtyText(e: Pick<Offer, 'qty' | 'packCount' | 'deal'>, unit: Unit): string {
  if (unit === 'pc' && e.qty === 1) return e.packCount > 1 ? `${e.packCount} حبة` : 'حبة وحدة';
  const per = unit === 'L' && e.qty < 1 ? `${Math.round(e.qty * 1000)} مل` : `${+e.qty.toFixed(2)} ${UNIT_AR[unit]}`;
  return (e.packCount > 1 ? `${e.packCount} × ${per}` : per) + (e.deal === 'b1g1' ? ' (+ مثلها مجاناً)' : '');
}
