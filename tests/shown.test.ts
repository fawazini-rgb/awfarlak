import assert from 'node:assert/strict';
import { test } from 'node:test';

import { goneFrom, readingQueue, soldOut, type Shown } from '../scripts/collect/shown.ts';

const row = (id: string, observed_at = '2026-12-24'): Shown => ({
  url: `https://s/${id}`, external_id: id, qty: 1, pack_count: 1,
  products: { name_ar: id, match_key: `${id}|1pcx1`, unit: 'pc', category: 'أخرى' },
  latest_prices: [{ price: 2, was_price: 3, observed_at }],
});

test('a product missing from the full catalogue is sent out of stock, as the same listing', () => {
  const gone = goneFrom(new Set(['a']), [row('a'), row('b')]);
  assert.deepEqual(gone.map((g) => g.external_id), ['b']);
  const item = soldOut(gone[0])!;
  assert.equal(item.in_stock, false);
  assert.equal(item.match_key, 'b|1pcx1');
  assert.equal(item.price, 2);
});

test('a catalogue that suddenly misses most products hides nothing', () => {
  assert.deepEqual(goneFrom(new Set(['x0']), Array.from({ length: 100 }, (_, i) => row(`x${i}`))), []);
});

test('listings without a store id are left alone', () => {
  assert.deepEqual(goneFrom(new Set(['a']), [{ ...row('b'), external_id: null }]), []);
});

test('shown products are read before new pages, oldest first', () => {
  const shown = [row('new', '2026-12-24'), row('old', '2026-12-20'), row('mid', '2026-12-22')];
  assert.deepEqual(readingQueue(shown, ['f1', 'f2', 'f3'], 4), ['https://s/old', 'https://s/mid', 'https://s/new', 'f1']);
  assert.deepEqual(readingQueue([], ['f1', 'f2'], 5), ['f1', 'f2']);
  assert.equal(readingQueue(shown, ['f1', 'f2'], 100).length, 5);
});
