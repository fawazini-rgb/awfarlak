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
  const usedShareholder = !!o.shareholderPrice && o.store.isCoop && prefs.coopIds.includes(o.store.id);
  const paid = usedShareholder ? (o.shareholderPrice as number) : o.price;
  const delivery = prefs.includeDelivery ? o.store.deliveryFee : 0;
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
 * Drops offers whose unit price is far from the others: almost always a size read wrongly
 * (a single can joined to a carton). A wrong "cheapest" price misleads, so it is hidden.
 */
export function dropOutliers<T extends { unitPrice: number }>(list: T[]): T[] {
  if (list.length < 2) return list;
  const sorted = list.map((e) => e.unitPrice).sort((a, b) => a - b);
  if (list.length === 2) return sorted[1] > sorted[0] * 3 ? list.filter((e) => e.unitPrice === sorted[1]) : list;
  const mid = sorted[Math.floor(sorted.length / 2)];
  return list.filter((e) => e.unitPrice >= mid / 3 && e.unitPrice <= mid * 3);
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
export function compare(offers: Offer[], cls: FreshnessClass, prefs: Prefs, now = Date.now(), unit?: Unit): Evaluated[] {
  return dropOutliers(alignUnknownCounts(offers, unit).map((o) => evaluate(o, cls, prefs, now, unit)))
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
