import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isAllowed, matchKey, parseRobots, parseSize } from '../scripts/collect/lib.ts';

test('size parsing', () => {
  assert.deepEqual(parseSize('مياه 12 × 330 مل'), { qty: 0.33, pack: 12, unit: 'L' });
  assert.deepEqual(parseSize('الربيع شراب البرتقال - 18 × 125 مل'), { qty: 0.125, pack: 18, unit: 'L' });
  assert.deepEqual(parseSize('بيبسي كان مشروب غازي - 28 + 2 مجانا × 250 مل'), { qty: 0.25, pack: 30, unit: 'L' });
  assert.deepEqual(parseSize('بيبسي مشروب غازي بلاك 250X24 مل'), { qty: 0.25, pack: 24, unit: 'L' });
  assert.deepEqual(parseSize('اكوا كول مياه 20 × 200 مل - 20 كرتون'), { qty: 0.2, pack: 400, unit: 'L' });
  assert.deepEqual(parseSize('موج مياه شرب 10 كرتون - 120 × 200 مل'), { qty: 0.2, pack: 120, unit: 'L' });
  assert.deepEqual(parseSize('فولفيك مياه معدنية 24 × 500 مل (3 + 1 مجانًا)'), { qty: 0.5, pack: 96, unit: 'L' });
  assert.deepEqual(parseSize('بيبسي مشروب غازي - 30 × 150 مل'), { qty: 0.15, pack: 30, unit: 'L' });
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

test('device specs are not weights', () => {
  assert.deepEqual(parseSize('سامسونج جالكسي إس ٢٦ ألترا أبيض 5G'), { qty: 1, pack: 1, unit: 'pc' });
  assert.deepEqual(parseSize('هاتف iPhone 17 بذاكرة 256 جيجابايت'), { qty: 1, pack: 1, unit: 'pc' });
  assert.equal(parseSize('بولند سكر أبيض - 100 × 5 جم').unit, 'kg');
});

test('Arabic decimal comma in sizes', () => {
  assert.deepEqual(parseSize('أريال مسحوق الغسيل ٢،٢٥ كيلو'), { qty: 2.25, pack: 1, unit: 'kg' });
  assert.deepEqual(parseSize('بيبسي ٢،٢٥ لتر'), { qty: 2.25, pack: 1, unit: 'L' });
});

import { stockFromPage } from '../scripts/collect/magento.ts';
test('stock comes from the product data, not hidden template words', () => {
  assert.equal(stockFromPage('<meta itemprop="availability" content="InStock" /><span>غير متوفر</span>'), true);
  assert.equal(stockFromPage('<meta itemprop="availability" content="https://schema.org/OutOfStock" />'), false);
  assert.equal(stockFromPage('<div class="stock unavailable">نفذت الكمية</div>'), false);
});

import { productFromLd } from '../scripts/collect/ld.ts';
test('reads schema.org Product data from a page', () => {
  const html = `<script type="application/ld+json">{"@context":"https://schema.org","@type":"Product","name":"هاينز كاتشب الطماطم العضوية 580 جم","sku":"123","image":["https://x/y.jpg"],"offers":{"@type":"Offer","price":"1.200","priceCurrency":"KWD","availability":"https://schema.org/InStock"}}</script>`;
  const it = productFromLd(html, 'https://www.cityhyper.com/ar/heinz/')!;
  assert.equal(it.price, 1.2);
  assert.equal(it.qty, 0.58);
  assert.equal(it.unit, 'kg');
  assert.equal(it.in_stock, true);
  assert.equal(it.external_id, '123');
  const out = productFromLd(html.replace('InStock', 'OutOfStock'), 'u')!;
  assert.equal(out.in_stock, false);
  assert.equal(productFromLd(html.replace('KWD', 'SAR'), 'u'), null);
});

test('finds a Product nested inside another schema.org object', () => {
  const html = `<script type="application/ld+json">{"@type":"WebPage","mainEntity":{"@type":"Product","name":"خبز 550 جم","offers":{"price":2.45,"priceCurrency":"KWD"}}}</script>`;
  assert.equal(productFromLd(html, 'u')!.price, 2.45);
});

test('diapers are counted, the baby weight is not their size', () => {
  assert.deepEqual(parseSize('بامبرز حفاضات بانتس التيميت كومفورت مقاس 7 من +17 كجم - 32 حفاضة'), { qty: 1, pack: 32, unit: 'pc' });
  assert.deepEqual(parseSize('حفاضات بامبرز للحماية من الطفح  مقاس 6، 13+كجم، صندوق عملاق 72 عدد'), { qty: 1, pack: 72, unit: 'pc' });
  assert.deepEqual(parseSize('بامبرز بيبي ألتيميت كومفورت – حفاضات تيب المقاس 7 (15+ كغ) – صندوق توفير كبير 52 قطعة'), { qty: 1, pack: 52, unit: 'pc' });
});

test('a slogan in the Product name is replaced by the offer name', () => {
  const html = `<script type="application/ld+json">{"@type":"Product","name":"اشتر بأفضل الأسعار من ممزورلد","offers":{"name":"كريم طفح الحفاض من ماركة سيباميد 100 مل","price":"1.99","priceCurrency":"KWD"}}</script>`;
  assert.equal(productFromLd(html, 'u')!.name, 'كريم طفح الحفاض من ماركة سيباميد 100 مل');
});

test('barcodes are normalised and checked', async () => {
  const { normalizeGtin } = await import('../scripts/collect/lib.ts');
  assert.equal(normalizeGtin('6281050115041'), '6281050115041');
  assert.equal(normalizeGtin('6281050115042'), null); // wrong check digit
  assert.equal(normalizeGtin('010100100592_1'), null);
  assert.equal(normalizeGtin('012000001291'), '0012000001291'); // UPC-12 → EAN-13
});

test('City Hyper sizes: size first, comma lists, body-weight ranges', () => {
  assert.deepEqual(parseSize('ناشونال بهارات برياني دجاج 45X2 جم'), { qty: 0.045, pack: 2, unit: 'kg' });
  assert.deepEqual(parseSize('تويكس اكسترا شوكولاتة 37.5X2 جم'), { qty: 0.0375, pack: 2, unit: 'kg' });
  assert.deepEqual(parseSize('أكتيميل حليب بنكهة التوت 93X4 مل'), { qty: 0.093, pack: 4, unit: 'L' });
  assert.deepEqual(parseSize('توينينجز أسام شاي أسود - 25 × 2 جم'), { qty: 0.002, pack: 25, unit: 'kg' });
  assert.deepEqual(parseSize('كلير شامبو عناية كاملة 3 في 1، 900 مل'), { qty: 0.9, pack: 1, unit: 'L' });
  assert.deepEqual(parseSize('أرز 1,500 جم'), { qty: 1.5, pack: 1, unit: 'kg' });
  assert.deepEqual(parseSize('دراي نايتس تين بجامة بانتس 8-13 سنة (30-48 كجم) 13 قطعة'), { qty: 1, pack: 13, unit: 'pc' });
  assert.deepEqual(parseSize('دارلينغز أدفانسد رقم 6 عائلي إكسترا كبير بلس 18-30 كغ - 22 قطعة'), { qty: 1, pack: 22, unit: 'pc' });
});

test('sizes over 30 kg or L are not trusted, except capacities', () => {
  assert.deepEqual(parseSize('ي دي دي حليب خالي الدسم 250 لتر'), { qty: 1, pack: 1, unit: 'pc' });
  assert.deepEqual(parseSize('تشوبا تشوبز أفضل أنواع المصاصات 120 قطعة 1440 كجم'), { qty: 1, pack: 120, unit: 'pc' });
  assert.deepEqual(parseSize('غلاد أكياس قمامة سوداء كبيرة 110 لتر 20 كيس'), { qty: 110, pack: 20, unit: 'L' });
});

test('Drops: the size at the end of the description joins the name', () => {
  const html = `<script type="application/ld+json">{"@type":"Product","name":"كريمة سائلة للطبخ من كي دي دي","description":"قوام سائل ناعم وكريمي مثالي للطبخ الغني والصلصات - 1 لتر","sku":"6271002104803","offers":{"price":"1.9","priceCurrency":"KWD"}}</script>`;
  const it = productFromLd(html, 'https://drops.me/ar-kw/p/KW004256_EA')!;
  assert.equal(it.name, 'كريمة سائلة للطبخ من كي دي دي - 1 لتر');
  assert.equal(it.qty, 1); assert.equal(it.unit, 'L');
  const brush = productFromLd(html.replace('للطبخ الغني والصلصات - 1 لتر', 'تنظيف بين الأسنان - فرشاة أسنان ناعمة').replace('كريمة سائلة للطبخ من كي دي دي', 'فرشاة أسنان'), 'https://drops.me/x')!;
  assert.equal(brush.name, 'فرشاة أسنان');
});

test('City Hyper tight X: size × count, tea bags share the total', () => {
  assert.deepEqual(parseSize('مارس شوكولاتة 51X24 جم'), { qty: 0.051, pack: 24, unit: 'kg' });
  assert.deepEqual(parseSize('شايزاب شاي كرك بالحليب سريع التحضير 20X10 جم'), { qty: 0.02, pack: 10, unit: 'kg' });
  assert.deepEqual(parseSize('ليبتون شاى أخضر بالليمون 32.5X25 جم'), { qty: 0.0013, pack: 25, unit: 'kg' });
});

test('Drops cartons carry their count or say carton', () => {
  const page = (img: string, desc: string) => `<script type="application/ld+json">{"@type":"Product","name":"عصير تفاح من نادك","image":["${img}"],"description":"${desc}","sku":"6281057015726","offers":{"price":"1.71","priceCurrency":"KWD"}}</script>`;
  const a = productFromLd(page('https://cdn.drops.me/r?f=kwt/p/KW088877_CARTON18_1.png', 'عصير نقي'), 'https://drops.me/ar-kw/p/KW088877_Carton')!;
  assert.equal(a.pack_count, 18);
  const b = productFromLd(page('https://cdn.drops.me/r?f=kwt/p/KW1_1.png', 'عصير نقي'), 'https://drops.me/ar-kw/p/KW1_Carton')!;
  assert.match(b.name, /كرتون$/);
  const c = productFromLd(page('https://cdn.drops.me/r?f=kwt/p/KW1_1.png', 'مكونات عالية الجودة - 24 حبة'), 'https://drops.me/ar-kw/p/KW1_Carton')!;
  assert.equal(c.pack_count, 24);
});

test('Drops cartons are not joined to the single piece by barcode', () => {
  const html = `<script type="application/ld+json">{"@type":"Product","name":"حليب","description":"لذيذ - 24 حبة","sku":"6271002162568","offers":{"price":"3","priceCurrency":"KWD"}}</script>`;
  const it = productFromLd(html, 'https://drops.me/ar-kw/p/KW008618_Carton')!;
  assert.equal(it.gtin, null);
  assert.equal(it.external_id, '6271002162568:carton');
});

test('City Hyper: the count from the page address when the name has none', () => {
  const html = `<script type="application/ld+json">{"@type":"Product","name":"ام اند امز شوكولاتة بالفول السوداني 45 جم","sku":"5000159461801","offers":{"price":"14.22","priceCurrency":"KWD"}}</script>`;
  const it = productFromLd(html, 'https://www.cityhyper.com/ar/grocery/m-m-s-peanut-chocolate-36x45g/')!;
  assert.equal(it.pack_count, 36); assert.equal(it.qty, 0.045);
  const one = productFromLd(html, 'https://www.cityhyper.com/ar/grocery/m-m-s-peanut-chocolate-45g/')!;
  assert.equal(one.pack_count, 1);
});

test('sizes: decimal thousands and litres written as ml', () => {
  const size = (n: string) => { const z = parseSize(n); return [z.qty, z.pack, z.unit]; };
  assert.deepEqual(size('ميرندا برتقال 1.250 مل'), [1.25, 1, 'L']);
  assert.deepEqual(size('ندى لبن كامل الدسم 1.750 مل'), [1.75, 1, 'L']);
  assert.deepEqual(size('سفن أب مشروب غازي خالي من السكر 1.25ml'), [1.25, 1, 'L']);
  assert.deepEqual(size('سيارا دجاج كامل 1.3 جم'), [1.3, 1, 'kg']);
  assert.deepEqual(size('سجا شاي أسود - 100 كيس × 1.5 جم'), [0.0015, 100, 'kg']);
  assert.deepEqual(size('ليبتون شاي بالليمون 20 x 1.6 gm'), [0.0016, 20, 'kg']);
  assert.deepEqual(size('ارز 1.500 كجم'), [1.5, 1, 'kg']);
});

import { parseCsv } from '../scripts/collect/csv.ts';
test('CSV: quoted commas, quotes, line breaks and a BOM', () => {
  assert.deepEqual(parseCsv('\uFEFFSKU,الاسم,رابط_الصورة\r\n12,"شاحن, 20W ""سريع""\nأبيض",https://a/x.jpg\r\n'),
    [{ SKU: '12', 'الاسم': 'شاحن, 20W "سريع"\nأبيض', 'رابط_الصورة': 'https://a/x.jpg' }]);
});

test('a box weight is not multiplied by the pieces in the box', () => {
  const size = (n: string, price?: number) => { const s = parseSize(n, price); return [s.qty, s.pack, s.unit]; };
  assert.deepEqual(size('جولد سيلون شاي اسود 100 كيس شاي - 200 جم'), [0.002, 100, 'kg']);
  assert.deepEqual(size('امريكانا برجر لحم 24x1344 جم'), [0.056, 24, 'kg']);
  assert.deepEqual(size('ماريو بسكويت جلوكوز 12 قطعه 540 جم', 0.485), [0.54, 1, 'kg']);
  // real multi-packs stay as they are
  assert.deepEqual(size('المنيس شاي كرك - 10 × 20 جم', 0.99), [0.02, 10, 'kg']);
  assert.deepEqual(size('امريكانا فول مدمس 400 غ 4 حبه', 0.715), [0.4, 4, 'kg']);
  assert.deepEqual(size('ساديا نقانق دجاج مجمد 4x340 جم', 0.99), [0.34, 4, 'kg']);
  assert.deepEqual(size('خبز عربي ابيض 75 جم 5 حبه', 0.05), [0.075, 5, 'kg']);
});

test('fresh produce written as 1 g is a kilo, saffron is not', () => {
  assert.equal(parseSize('عنب احمر لبناني 1 جم', 2.21).qty, 1);
  assert.equal(parseSize('مجدي زعفران اسباني 1 جم', 3.48).qty, 0.001);
});

test('a box of chocolates or cheese slices is weighed once', () => {
  assert.deepEqual(parseSize('فيريرو روشيه شوكولاتة حليب بالبندق الفاخرة 30 قطعة - 375 جم', 3.995), { qty: 0.375, pack: 1, unit: 'kg' });
  assert.deepEqual(parseSize('ميما جاردنز جبنة موزاريلا سلايس، ١٠ حبات 200 g', 0.555), { qty: 0.2, pack: 1, unit: 'kg' });
  // a real carton keeps its count
  assert.deepEqual(parseSize('كيندر شوكولاتة 24 × 50 جم', 4.5), { qty: 0.05, pack: 24, unit: 'kg' });
});
