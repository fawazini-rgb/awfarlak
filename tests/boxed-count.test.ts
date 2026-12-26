import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boxedCount } from '../scripts/maint/boxed-count.ts';

const kg = (qty: number, pack: number) => ({ qty, pack, unit: 'kg' });

test('a count inside the box becomes one box', () => {
  assert.deepEqual(boxedCount('كيندر كيندريني شوكولاته 250X20 جم', kg(0.25, 20), 1.39), kg(0.25, 1));
  assert.deepEqual(boxedCount('ميما جاردنز جبنة موزاريلا سلايس، ١٠ حبات 200 g', kg(0.2, 10), 1.2), kg(0.2, 1));
});

test('sizes the name does not settle are left alone', () => {
  assert.equal(boxedCount('حلواني طحينة ممتازة سادة 500 جم', kg(0.5, 2), 2.25), null);
  assert.equal(boxedCount('معقم مرحاض لوبلو رباعى اخضر 38 جم', kg(0.038, 4)), null);
  assert.equal(boxedCount('لوزين خبز البرجر بالسمسم 6 x 67 g', kg(0.067, 6), 0.3), null);
  assert.equal(boxedCount('fa roll on value pack 2 50 ml', { qty: 0.05, pack: 2, unit: 'L' }, 1.49), null);
  assert.equal(boxedCount('ثلاجة هيتاشي سعة 409 لتر', { qty: 1, pack: 1, unit: 'pc' }, 199.9), null);
});
