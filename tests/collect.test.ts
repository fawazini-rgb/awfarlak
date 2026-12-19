import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isAllowed, matchKey, parseRobots, parseSize } from '../scripts/collect/lib.ts';

test('size parsing', () => {
  assert.deepEqual(parseSize('مياه 12 × 330 مل'), { qty: 0.33, pack: 12, unit: 'L' });
  assert.deepEqual(parseSize('الربيع شراب البرتقال - 18 × 125 مل'), { qty: 0.125, pack: 18, unit: 'L' });
  assert.deepEqual(parseSize('أرز بسمتي 5 كجم'), { qty: 5, pack: 1, unit: 'kg' });
  assert.deepEqual(parseSize('Kiri cheese 240 g'), { qty: 0.24, pack: 1, unit: 'kg' });
  assert.deepEqual(parseSize('حليب ١ لتر'), { qty: 1, pack: 1, unit: 'L' });
  assert.deepEqual(parseSize('مناديل وجه 5 حبات'), { qty: 1, pack: 5, unit: 'pc' });
  assert.deepEqual(parseSize('قلاية هوائية من Philips'), { qty: 1, pack: 1, unit: 'pc' });
});

test('same product, different word order → same key', () => {
  const a = matchKey('مياه النبع الصافي 330 مل', parseSize('مياه النبع الصافي 330 مل'));
  const b = matchKey('النبع الصافي مياه - 330 مل', parseSize('النبع الصافي مياه - 330 مل'));
  assert.equal(a, b);
});

test('robots.txt rules', () => {
  const nader = parseRobots('User-agent: *\nSitemap: x\n\nUser-agent: *\nDisallow: /\n');
  assert.equal(isAllowed(nader, '/ar/shop'), false);
  const sheeel = parseRobots('User-agent: Googlebot-Image\nDisallow:\n\nUser-agent: *\nDisallow: /catalogsearch/\nDisallow: /catalog/product/view/\n');
  assert.equal(isAllowed(sheeel, '/ar/philips-air-fryer.html'), true);
  assert.equal(isAllowed(sheeel, '/catalogsearch/result?q=x'), false);
  const ninja = parseRobots('User-Agent: *\nAllow: /\nDisallow: /search?q=\nDisallow: /kw/ar/Pharmacy\n');
  assert.equal(isAllowed(ninja, '/kw/ar/grocery'), true);
  assert.equal(isAllowed(ninja, '/kw/ar/Pharmacy/x'), false);
});

import { cleanName } from '../scripts/collect/d4d.ts';
test('flyer name cleanup', () => {
  const raw = 'save 24 % 0.990 kd 0.750 kd koo kod kdd حليب قليل الدسم بنكهة الفراولة kdd chocolate milk r كي دي دي حليب بنكهة الفراولة أو الشوكولاتة ٢٥٠ مل kdd chocolate or strawberry flavor milk 250 ml x6\nthe sultan center\nمركز سلطان\n';
  const r = cleanName(raw, 'The Sultan Center');
  assert.deepEqual(r.prices, [0.99, 0.75]);
  assert.match(r.name, /حليب/);
  assert.match(r.name, /٢٥٠ مل|250/);
  assert.doesNotMatch(r.name, /\bkd\b|save/i);
});

test('device specs are not weights', () => {
  assert.deepEqual(parseSize('سامسونج جالكسي إس ٢٦ ألترا أبيض 5G'), { qty: 1, pack: 1, unit: 'pc' });
  assert.deepEqual(parseSize('هاتف iPhone 17 بذاكرة 256 جيجابايت'), { qty: 1, pack: 1, unit: 'pc' });
  assert.equal(parseSize('بولند سكر أبيض - 100 × 5 جم').unit, 'kg');
});

test('Arabic decimal comma in sizes', () => {
  assert.deepEqual(parseSize('أريال مسحوق الغسيل ٢،٢٥ كيلو'), { qty: 2.25, pack: 1, unit: 'kg' });
  assert.deepEqual(parseSize('بيبسي ٢،٢٥ لتر'), { qty: 2.25, pack: 1, unit: 'L' });
});
