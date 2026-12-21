import test from 'node:test';
import assert from 'node:assert/strict';
import { brandOf, sizeOf, formOf, wordStartMatch } from '../src/lib/filters.ts';

test('brand from the start or from "من X" at the end', () => {
  assert.equal(brandOf('تايد مسحوق غسيل 7 كجم'), 'تايد');
  assert.equal(brandOf('مسحوق الغسيل سريع المفعول من تايد'), 'تايد');
  assert.equal(brandOf('مسحوق غسيل 3 كجم'), null);
  assert.equal(brandOf('برسيل جل 3 لتر'), 'برسيل');
});

test('size labels from the match key', () => {
  assert.equal(sizeOf('x|1.8Lx2')?.label, '1.8 لتر × 2');
  assert.equal(sizeOf('x|0.5kgx1')?.label, '500 جم');
  assert.equal(sizeOf('x|1pcx1'), null);
});

test('form and word-start matching', () => {
  assert.equal(formOf('تايد مسحوق غسيل'), 'مسحوق / بودرة');
  assert.equal(formOf('تايد باور جل 1.8 لتر'), 'سائل / جل');
  assert.ok(wordStartMatch('مسحوق الغسيل من تايد', ['تايد']));
  assert.ok(!wordStartMatch('شامبو ديتوكس بيبتايد', ['تايد']));
  assert.ok(wordStartMatch('سائل التايد', ['تايد']));
});
