import assert from 'node:assert/strict';
import { test } from 'node:test';

import { decide, messages, type Snap, type Watched } from '../src/lib/alerts-rule.ts';

const now = Date.parse('2026-12-26T12:00:00Z');
const ago = (h: number) => new Date(now - h * 36e5).toISOString();
const s = (listingId: number, price: number, o: Partial<Snap> = {}): Snap => ({
  listingId, storeId: `s${listingId}`, store: `محل ${listingId}`, qty: 3, packCount: 1, price, inStock: true, observedAt: ago(1), ...o,
});
const tide: Watched = { unit: 'kg', freshnessClass: 'grocery' };
const was = (...snap: Snap[]) => ({ snap: snap.map((x) => ({ ...x, observedAt: ago(10) })), snapAt: ago(9) });

test('a store lowering its price below the lowest one is a drop', () => {
  const d = decide(was(s(1, 2.95), s(2, 3.2)), [s(1, 2.45), s(2, 3.2)], tide, now);
  assert.deepEqual([d.drop?.price, d.drop?.was, d.drop?.store, d.rebase], [2.45, 2.95, 'محل 1', true]);
  const other = decide(was(s(1, 2.95), s(2, 3.2)), [s(1, 2.95), s(2, 2.7)], tide, now);
  assert.deepEqual([other.drop?.price, other.drop?.was, other.drop?.store], [2.7, 2.95, 'محل 2']);
});
test('no alert when the lowest price did not fall', () => {
  assert.equal(decide(was(s(1, 2.95), s(2, 3.2)), [s(1, 2.95), s(2, 3.1)], tide, now).drop, undefined);
  assert.equal(decide(was(s(1, 2.95)), [s(1, 2.95)], tide, now).drop, undefined);
  assert.equal(decide(was(s(1, 2.95)), [s(1, 3.5)], tide, now).drop, undefined);
});
test('a corrected size is not a drop', () => {
  assert.equal(decide(was(s(1, 2.95)), [s(1, 2.95, { qty: 6 })], tide, now).drop, undefined);
  assert.equal(decide(was(s(1, 2.95)), [s(1, 2.5, { packCount: 2 })], tide, now).drop, undefined);
});
test('a newly added store, and an old price read again, are not drops', () => {
  assert.equal(decide(was(s(1, 2.95)), [s(1, 2.95), s(2, 2)], tide, now).drop, undefined);
  // Store 1 was too old to compare (over 14 days); now it is read again at the same price.
  const w = { snap: [s(1, 2, { observedAt: ago(24 * 20) }), s(2, 2.95, { observedAt: ago(10) })], snapAt: ago(9) };
  assert.equal(decide(w, [s(1, 2), s(2, 2.95)], tide, now).drop, undefined);
});
test('a cheaper price that may still be on the shelf blocks the alert', () => {
  const w = { snap: [s(1, 2, { observedAt: ago(24 * 5) }), s(2, 2.95, { observedAt: ago(10) })], snapAt: ago(9) };
  assert.equal(decide(w, [s(1, 2, { observedAt: ago(24 * 5) }), s(2, 2.5)], tide, now).drop, undefined);
});
test('back in stock for less is a drop, out of stock is not', () => {
  const d = decide(was(s(1, 2.5, { inStock: false }), s(2, 2.95)), [s(1, 2.5), s(2, 2.95)], tide, now);
  assert.deepEqual([d.drop?.price, d.drop?.was], [2.5, 2.95]);
  assert.equal(decide(was(s(1, 2.95)), [s(1, 2, { inStock: false })], tide, now).drop, undefined);
});
test('an unconfirmed (old) price never alerts', () => {
  assert.equal(decide(was(s(1, 2.95)), [s(1, 2.45, { observedAt: ago(24 * 4) })], tide, now).drop, undefined);
});
test('a fake deal is not a drop', () => {
  assert.equal(decide(was(s(1, 2.95)), [s(1, 2.45, { wasPrice: 4, avg30: 2.4 })], tide, now).drop, undefined);
});
test('small falls add up until they are worth a notification', () => {
  const w = was(s(1, 1));
  assert.deepEqual(decide(w, [s(1, 0.997)], tide, now), { rebase: false });
  assert.equal(decide(w, [s(1, 0.985)], tide, now).drop?.was, 1);
});
test('more than half off waits for a second reading of the store', () => {
  const w = was(s(1, 10));
  const first = decide(w, [s(1, 1.2)], tide, now);
  assert.equal(first.drop, undefined);
  assert.equal(first.rebase, false);
  assert.ok(first.pending);
  assert.equal(decide({ ...w, pending: first.pending }, [s(1, 1.2)], tide, now).drop, undefined); // same reading
  assert.equal(decide({ ...w, pending: first.pending }, [s(1, 1.2, { observedAt: ago(0.2) })], tide, now).drop?.price, 1.2);
  assert.deepEqual(decide({ ...w, pending: first.pending }, [s(1, 10, { observedAt: ago(0.2) })], tide, now), { rebase: true });
});
test('a price going up and down alerts once, a new low alerts again', () => {
  const lastDrop = { price: 2.45, was: 2.95, store: 'محل 1', at: ago(24) };
  assert.equal(decide({ ...was(s(1, 2.95)), lastDrop }, [s(1, 2.45)], tide, now).drop, undefined);
  assert.equal(decide({ ...was(s(1, 2.95)), lastDrop }, [s(1, 2.2)], tide, now).drop?.price, 2.2);
});
test('messages: one each, a single one for many', () => {
  const drop = { price: 2.45, was: 2.95, store: 'لولو', at: ago(0) };
  const m = messages([{ id: 7, name: 'تايد 3 كيلو', drop }]);
  assert.deepEqual(m, [{ title: 'نزل سعر تايد 3 كيلو', body: 'صار 2.450 د.ك في لولو، وكان أرخص سعر 2.950 د.ك', url: `/product/7?at=${now}`, tag: 'product-7' }]);
  assert.equal(messages(Array.from({ length: 6 }, (_, i) => ({ id: i, name: `م${i}`, drop }))).length, 1);
});
