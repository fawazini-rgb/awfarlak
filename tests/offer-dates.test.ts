import test from 'node:test';
import assert from 'node:assert/strict';
import { offerDatesText } from '../src/lib/offer-dates.ts';

const now = Date.parse('2026-12-26T06:00:00Z'); // 26 Dec in Kuwait
test('an Instagram offer shows start, end and days left (Fawaz 2026-12-26)', () => {
  assert.equal(offerDatesText({ url: 'https://www.instagram.com/p/x/', validFrom: '2026-12-24', validUntil: '2026-12-28' }, now),
    'عرض إنستقرام: يبدأ 24 ديسمبر · ينتهي 28 ديسمبر · باقي يومين');
});
test('a missing date is said to be missing, never guessed', () => {
  assert.equal(offerDatesText({ url: 'https://www.instagram.com/p/x/', postedOn: '2026-12-25' }, now),
    'عرض إنستقرام: البداية غير مذكورة (نُشر 25 ديسمبر) · النهاية غير مذكورة');
  assert.equal(offerDatesText({ url: 'https://www.instagram.com/p/x/', validUntil: '2026-12-26' }, now),
    'عرض إنستقرام: البداية غير مذكورة · ينتهي 26 ديسمبر · آخر يوم اليوم');
});
test('store website prices show no offer dates', () => {
  assert.equal(offerDatesText({ url: 'https://www.sultan-center.com/x', validUntil: '2026-12-28' }, now), null);
});
