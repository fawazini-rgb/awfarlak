// When does a followed product get an alert (fixed rule 6)? Only for a real drop: the lowest price in the comparison
// fell because a store lowered its own price, or has the product in stock again for less. A corrected size, a newly
// added store or an old price read again is not a drop. Uses the product page's own comparison (pricing.ts), so the
// alert always names the price the page shows.
import { compare, type Evaluated } from './pricing.ts';
import { DEFAULT_PREFS, type FreshnessClass, type Offer, type Unit } from './types.ts';

/** One store's price as saved by watch_snap() (0061). */
export type Snap = {
  listingId: number; storeId: string; store: string; qty: number; packCount: number; price: number;
  wasPrice?: number | null; deal?: 'b1g1' | null; inStock: boolean; observedAt: string; avg30?: number | null;
};
export type Drop = { price: number; was: number; store: string; at: string };
export type Pending = { listingId: number; price: number; observedAt: string };
export type Watched = { unit: Unit; freshnessClass: FreshnessClass; gptPath?: number[] | null };
export type Decision = {
  drop?: Drop;
  /** false: keep measuring from the prices saved before (a drop too small so far, or one not confirmed yet). */
  rebase: boolean;
  pending?: Pending;
};

const MIN_KWD = 0.005, MIN_PCT = 0.01; // below 5 fils or 1% is not worth a notification
const DOUBTFUL = 0.5; // more than half off: often a carton read as one piece, so the store is read a second time first
const REPEAT_MS = 3 * 86_400_000; // a price going up and down does not alert again and again
const EPS = 0.0005;

const toOffer = (s: Snap): Offer => ({
  listingId: s.listingId, qty: Number(s.qty), packCount: s.packCount, price: Number(s.price), wasPrice: s.wasPrice, deal: s.deal,
  inStock: s.inStock, observedAt: s.observedAt, avg30: s.avg30, source: 'web', verified: false, ratingCount: 0,
  store: { id: s.storeId, nameAr: s.store, kind: '', area: '', deliveryFee: 0, isCoop: false },
});

/** The lowest price known at that time. An older, unconfirmed price counts too: it may still be on the shelf. */
function lowest(snaps: Snap[], p: Watched, now: number): Evaluated | undefined {
  return compare(snaps.map(toOffer), p.freshnessClass, DEFAULT_PREFS, now, p.unit, p.gptPath)
    .filter((e) => e.inStock && !e.fakeDeal)
    .sort((a, b) => a.unitPrice - b.unitPrice)[0];
}

export function decide(w: { snap: Snap[]; snapAt: string; pending?: Pending | null; lastDrop?: Drop | null }, offers: Snap[], p: Watched, now = Date.now()): Decision {
  const before = lowest(w.snap, p, Date.parse(w.snapAt));
  const best = lowest(offers, p, now);
  if (!before || !best || best.age !== 'fresh' || best.unitPrice >= before.unitPrice - 1e-9) return { rebase: true };
  const size = (s?: Snap) => s && `${Number(s.qty)}x${s.packCount}`;
  const own = w.snap.find((s) => s.listingId === best.listingId);
  const sold = offers.find((s) => s.listingId === best.listingId);
  if (!own || size(own) !== size(sold)) return { rebase: true }; // new to us, or its size was corrected
  const lowered = best.paid < Number(own.price) - EPS;
  if (!lowered && own.inStock) return { rebase: true }; // the same price as before, only read again
  const sameSize = size(w.snap.find((s) => s.listingId === before.listingId)) === size(sold);
  const was = sameSize ? before.paid : lowered ? Number(own.price) : 0;
  if (was <= best.paid) return { rebase: true };
  if (was - best.paid < MIN_KWD - 1e-9 || (was - best.paid) / was < MIN_PCT) return { rebase: false };
  if (best.paid < was * DOUBTFUL) {
    const seen = w.pending;
    const again = seen && seen.listingId === best.listingId && Math.abs(seen.price - best.paid) < EPS;
    if (!again) return { rebase: false, pending: { listingId: best.listingId, price: best.paid, observedAt: best.observedAt } };
    if (Date.parse(best.observedAt) <= Date.parse(seen.observedAt)) return { rebase: false, pending: seen };
  }
  const last = w.lastDrop;
  if (last && now - Date.parse(last.at) < REPEAT_MS && best.paid >= last.price - EPS) return { rebase: true };
  return { rebase: true, drop: { price: best.paid, was, store: best.store.nameAr, at: new Date(now).toISOString() } };
}

export type Message = { title: string; body: string; url: string; tag: string };
const kwd = (v: number) => `${v.toFixed(3)} د.ك`;

/** One notification per product; more than 4 at once become a single one that opens the favourites page. */
export function messages(drops: { id: number; name: string; drop: Drop }[]): Message[] {
  if (drops.length > 4) {
    const names = drops.slice(0, 3).map((d) => d.name).join('، ');
    return [{ title: `نزل سعر ${drops.length} ${drops.length > 10 ? 'منتج' : 'منتجات'} تتابعها`, body: `${names} وغيرها`, url: '/?dept=favs', tag: 'drops' }];
  }
  return drops.map(({ id, name, drop }) => ({
    title: `نزل سعر ${name}`,
    body: `صار ${kwd(drop.price)} في ${drop.store}، وكان أرخص سعر ${kwd(drop.was)}`,
    url: `/product/${id}?at=${Date.parse(drop.at)}`, tag: `product-${id}`,
  }));
}
