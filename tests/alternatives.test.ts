import assert from 'node:assert/strict';
import { test } from 'node:test';

import { alternativeFloor, similarProduct } from '../src/lib/alternatives.ts';

const FISH = [412, 422, 432, 4629, 5812], TOMATO = [412, 422, 430, 5793, 6703], VEG = [412, 422, 430, 5793];
const MEAT = [412, 422, 432, 4628, 5805], YOGHURT = [412, 422, 428, 1954], NAPPY = [537, 540, 551], PERFUME = [469, 2915, 473, 479];
const p = (name_ar: string, gpt_path: number[]) => ({ name_ar, gpt_path });
const same = (a: string, b: string, path: number[]) => similarProduct(p(a, path), p(b, path));

test('another Google category is never an alternative (yoghurt for a fish, lettuce for tomatoes)', () => {
  assert.equal(similarProduct(p('سمك ميد عماني طازج 1 kg', FISH), p('الصافي زبادي كامل الدسم 1 كجم', YOGHURT)), false);
  assert.equal(similarProduct(p('طماطم كرزية كويتية', TOMATO), p('خس مدور كرتون كويتي 750غ', [...VEG, 6704])), false);
});

test('same category, but another kind by name', () => {
  assert.equal(same('سمك ميد عماني طازج 1 kg', 'سمك بلطي مصري مبرد 1 كجم', FISH), false);
  assert.equal(same('امريكانا كوردن بلو الدجاج 500 غ', 'عظام بقر طازجة 500 جم', MEAT), false);
  assert.equal(same('طماطم كرزية هولندية 500 جم', 'طماطم كويتي طازجة 500 جم', TOMATO), false);
  assert.equal(same('بامبرز حفاضات مقاس 6 - 48 حبة', 'بامبرز حفاضات مقاس 2 - 48 حبة', NAPPY), false);
  assert.equal(same('اوراق البربير الكويتي 100 جم', 'فجل كويتي 100 جم', VEG), false);
});

test('the same kind from another brand or in English is one', () => {
  assert.equal(same('أمريكانا فيليه دجاج 750 جم', 'سيارا فيليه دجاج - 750 جم', MEAT), true);
  assert.equal(same('طماطم كرزية هولندية 500 جم', 'طماطم شيري كويتي طازجة - 500 جم', TOMATO), true);
  assert.equal(same('جوهرة البحر روبيان مجمد 400 جم', 'Frozen Shrimps 400 g', FISH), true);
  // «فريش» is not «ريش» (ribs) with a letter in front.
  assert.equal(same('فيري سائل غسيل أطباق لايم 730 مل', 'فيري سائل غسيل الصحون لايم فريش 730 مل', [536, 630, 623, 4973, 4975]), true);
  assert.equal(same('سانيتا بامبي حفاضات المرحلة 3 - 70 حفاضة', 'فلفت حفاضات رقم 3 - 70 حفاضة', NAPPY), true);
});

test('perfumes, unfiled products and bare wide categories get none', () => {
  assert.equal(same('عطر Good Girl للسيدات 80 مل', 'عطر Olympea للسيدات 80 مل', PERFUME), false);
  assert.equal(similarProduct(p('شي', []), p('شي', [])), false);
  assert.equal(same('منتج', 'منتج ثاني', [412, 422]), false);
  assert.ok(alternativeFloor([222, 223]) > alternativeFloor(FISH));
});
