import assert from 'node:assert/strict';
import { test } from 'node:test';
import { searchRank, searchWords, startsWordRe } from '../src/lib/search.ts';

const order = (q: string, names: string[]) => [...names].sort((a, b) => searchRank(a, searchWords(q)) - searchRank(b, searchWords(q)));

test('عيش and رز find rice before Arzco', () => {
  for (const q of ['عيش', 'رز', 'أرز']) assert.equal(order(q, ['أرزكو زيت زيتون', 'ويلز أرز بسمتي 5 كجم'])[0], 'ويلز أرز بسمتي 5 كجم');
});
test('روب is yoghurt before robots', () => {
  assert.equal(order('روب', ['مكنسة روبوت شاومي', 'كي دي دي روب 1 كجم'])[0], 'كي دي دي روب 1 كجم');
});
test('one thing, several spellings', () => {
  assert.deepEqual(searchWords('حفايظ'), searchWords('حفاضات'));
  assert.deepEqual(searchWords('مكرونة'), searchWords('معكرونة'));
  assert.ok(new RegExp(startsWordRe(['ارز'])).test('كيس الارز'));
});
test('eggs before egg cookers', () => {
  assert.ok(searchRank('مزارع ياسمين بيض حر', searchWords('بيض')) < searchRank('غلاية بيض 500 واط', searchWords('بيض'), true));
});
