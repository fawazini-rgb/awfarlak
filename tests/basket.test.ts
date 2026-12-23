import assert from 'node:assert/strict';
import { test } from 'node:test';

import { splitPlan, storePlans, type Line } from '../src/lib/basket.ts';

const o = (storeId: string, price: number) => ({ storeId, storeName: storeId, price, size: '1' });
const lines: Line[] = [
  { id: 1, n: 2, name: 'حليب', offers: [o('a', 0.5), o('b', 0.45)] },
  { id: 2, n: 1, name: 'رز', offers: [o('a', 3), o('b', 3.5)] },
  { id: 3, n: 1, name: 'شاي', offers: [o('b', 1)] },
];

test('the store with every item comes first, then the cheapest', () => {
  const p = storePlans(lines);
  assert.equal(p[0].storeId, 'b');
  assert.equal(p[0].have, 3);
  assert.ok(Math.abs(p[0].total - 5.4) < 1e-9);
  assert.deepEqual(p[1].missing, ['شاي']);
});

test('split takes each item from its cheapest store', () => {
  const s = splitPlan(lines);
  assert.ok(Math.abs(s.total - 4.9) < 1e-9);
  assert.equal(s.stores.length, 2);
});

import { boughtBefore, usualItems, type Trip } from '../src/lib/basket.ts';

const trips: Trip[] = [
  { date: '2026-12-20', items: [{ id: 1, n: 1, name: 'حليب', price: 0.5 }, { id: 2, n: 1, name: 'رز' }] },
  { date: '2026-12-13', items: [{ id: 1, n: 2, name: 'حليب', price: 0.6 }, { id: 3, n: 1, name: 'شاي' }] },
  { date: '2026-12-06', items: [{ id: 1, n: 1, name: 'حليب' }, { id: 3, n: 1, name: 'شاي' }] },
];

test('bought before counts trips and keeps the latest price', () => {
  const b = boughtBefore(trips);
  assert.equal(b[0].id, 1);
  assert.equal(b[0].times, 3);
  assert.equal(b[0].lastPrice, 0.5);
});

test('usual items are the ones bought in most recent trips and missing now', () => {
  assert.deepEqual(usualItems(trips, [1]).map((b) => b.id), [3]);
  assert.deepEqual(usualItems(trips.slice(0, 1), []), []);
});
