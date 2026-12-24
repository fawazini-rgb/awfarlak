import assert from 'node:assert/strict';
import { test } from 'node:test';

import { compare, evaluate, qtyText } from '../src/lib/pricing.ts';
import { matches, normalize } from '../src/lib/search.ts';
import { DEFAULT_PREFS, type Offer, type Product } from '../src/lib/types.ts';

const now = Date.parse('2026-12-19T12:00:00Z');
const store = (id: string, extra = {}) => ({ id, nameAr: id, kind: 'x', area: 'الكويت كلها', deliveryFee: 0, isCoop: false, ...extra });
const offer = (o: Partial<Offer>): Offer => ({
  listingId: 1, store: store('a'), qty: 1, packCount: 1, price: 1, inStock: true, source: 'web',
  observedAt: new Date(now - 3600e3).toISOString(), verified: false, ratingCount: 0, ...o,
});

test('unit price for multipacks and 1+1', () => {
  const e = evaluate(offer({ price: 2.4, qty: 1.5, packCount: 6 }), 'grocery', DEFAULT_PREFS, now);
  assert.equal(+e.unitPrice.toFixed(4), +(2.4 / 9).toFixed(4));
  const d = evaluate(offer({ price: 1, qty: 1, packCount: 1, deal: 'b1g1' }), 'grocery', DEFAULT_PREFS, now);
  assert.equal(d.unitPrice, 0.5);
  assert.equal(d.unitPriceNoDeal, 1);
  assert.equal(qtyText({ qty: 1.5, packCount: 6, deal: null }, 'L'), '6 × 1.5 لتر');
});

test('delivery fees are never added (Fawaz 2026-12-23)', () => {
  const o = offer({ price: 1, store: store('b', { deliveryFee: 0.5 }) });
  assert.equal(evaluate(o, 'grocery', DEFAULT_PREFS, now).final, 1);
});

test('fake deal when the discounted price is not below the 30-day average', () => {
  assert.equal(evaluate(offer({ price: 3.45, wasPrice: 4.2, avg30: 3.3 }), 'grocery', DEFAULT_PREFS, now).fakeDeal, true);
  assert.equal(evaluate(offer({ price: 2.45, wasPrice: 2.95, avg30: 2.9 }), 'grocery', DEFAULT_PREFS, now).fakeDeal, false);
  assert.equal(evaluate(offer({ price: 3, avg30: 2 }), 'grocery', DEFAULT_PREFS, now).fakeDeal, false); // no deal claimed
});

test('freshness: grocery 3/14 days, durable 7/30 days', () => {
  const at = (d: number) => new Date(now - d * 864e5).toISOString();
  assert.equal(evaluate(offer({ observedAt: at(2) }), 'grocery', DEFAULT_PREFS, now).age, 'fresh');
  assert.equal(evaluate(offer({ observedAt: at(4) }), 'grocery', DEFAULT_PREFS, now).age, 'stale');
  assert.equal(evaluate(offer({ observedAt: at(15) }), 'grocery', DEFAULT_PREFS, now).age, 'gone');
  assert.equal(evaluate(offer({ observedAt: at(5) }), 'durable', DEFAULT_PREFS, now).age, 'fresh');
  assert.equal(compare([offer({ observedAt: at(15) })], 'grocery', DEFAULT_PREFS, now).length, 0);
  assert.equal(compare([offer({ observedAt: at(15) })], 'grocery', { ...DEFAULT_PREFS, showStale: true }, now).length, 1);
});

test('shareholder prices are never used: the shelf price only (Fawaz 2026-12-23)', () => {
  const o = offer({ price: 1, shareholderPrice: 0.8, store: store('coop', { isCoop: true }) });
  assert.equal(evaluate(o, 'grocery', { ...DEFAULT_PREFS, coopIds: ['coop'] }, now).paid, 1);
});

test('sort: in stock, fresh, cheapest unit, own area first on ties', () => {
  const r = compare([
    offer({ listingId: 1, price: 0.5, inStock: false }),
    offer({ listingId: 2, price: 1 }),
    offer({ listingId: 3, price: 1, store: store('j', { area: 'الجهراء' }) }),
    offer({ listingId: 4, price: 0.9 }),
  ], 'grocery', DEFAULT_PREFS, now);
  assert.deepEqual(r.map((x) => x.listingId), [4, 3, 2, 1]);
});

test('search: dialect, hamza, typos, English, barcode', () => {
  const p: Product = { id: 1, gtin: '628100', nameAr: 'دجاج مجمد', nameEn: 'Frozen chicken', category: 'لحوم', unit: 'kg', freshnessClass: 'grocery' };
  const t: Product = { ...p, nameAr: 'مناديل وجه', nameEn: 'Facial tissues', gtin: '999' };
  assert.ok(matches(p, 'دياي'));
  assert.ok(matches(t, 'كلينكس'));
  assert.ok(matches(p, 'chicken'));
  assert.ok(matches(p, '628100'));
  assert.ok(matches(p, 'دجاح')); // typo
  assert.ok(!matches(t, 'دياي'));
  assert.equal(normalize('أرز قهوة'), 'ارز قهوه');
});

test('a price far below the others (single can joined to a carton) is hidden', async () => {
  const { dropOutliers } = await import('../src/lib/pricing.ts');
  assert.deepEqual(dropOutliers([{ unitPrice: 0.09 }, { unitPrice: 0.105 }, { unitPrice: 0.1 }]).length, 3);
  assert.deepEqual(dropOutliers([{ unitPrice: 0.003 }, { unitPrice: 0.105 }, { unitPrice: 0.1 }]).map((e) => e.unitPrice), [0.105, 0.1]);
  assert.deepEqual(dropOutliers([{ unitPrice: 0.09 }, { unitPrice: 2.7 }]).map((e) => e.unitPrice), [2.7]);
});

test('a pack with no count in its name is compared as the same pack (Sebamed wipes: Drops vs Mumzworld)', () => {
  const drops = offer({ listingId: 1, store: store('drops'), price: 1.6, qty: 1, packCount: 1 });
  const mumz = offer({ listingId: 2, store: store('mumzworld'), price: 1.45, qty: 1, packCount: 70 });
  const list = compare([drops, mumz], 'grocery', DEFAULT_PREFS, now, 'pc');
  assert.equal(list.length, 2);
  assert.equal(list[0].store.id, 'mumzworld');
});

test('a carton or a misread size never becomes the best price (0052)', () => {
  const shelf = (list: Partial<Offer>[]) => compare(list.map((o, i) => offer({ listingId: i, store: store(`s${i}`), ...o })), 'grocery', DEFAULT_PREFS, now, 'kg').map((e) => e.price);
  // M&M's 45 g: a box of 36 saved as one bag.
  assert.deepEqual(shelf([{ price: 14.22, qty: 0.045 }, { price: 0.425, qty: 0.045 }, { price: 0.42, qty: 0.045 }]), [0.42, 0.425]);
  assert.deepEqual(shelf([{ price: 7.4, qty: 0.8 }, { price: 0.84, qty: 0.8 }]), [0.84]);
  // Same shelf price, one size misread: both stores stay, cheapest first.
  assert.deepEqual(shelf([{ price: 0.4, qty: 0.002 }, { price: 0.385, qty: 2.25 }]), [0.385, 0.4]);
  // A single can joined to a carton is still left out.
  assert.deepEqual(shelf([{ price: 0.2, qty: 0.25, packCount: 24 }, { price: 2.5, qty: 0.25, packCount: 24 }]), [2.5]);
});
