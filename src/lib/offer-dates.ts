/**
 * Offers from an Instagram or TikTok post (Fawaz 2026-12-26, standing rule): next to the store, when the offer
 * starts, when it ends and how many days are left. A date the post does not give is said to be missing, never guessed.
 */
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const dayText = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
export function offerDatesText(e: { url?: string | null; validFrom?: string | null; validUntil?: string | null; postedOn?: string | null }, now = Date.now()): string | null {
  const from = e.url?.includes('instagram.com') ? 'إنستقرام' : e.url?.includes('tiktok.com') ? 'تيك توك' : null;
  if (!from) return null;
  const today = new Date(now + 3 * 36e5).toISOString().slice(0, 10); // Kuwait day
  const start = e.validFrom ? `يبدأ ${dayText(e.validFrom)}` : e.postedOn ? `البداية غير مذكورة (نُشر ${dayText(e.postedOn)})` : 'البداية غير مذكورة';
  let end = 'النهاية غير مذكورة';
  if (e.validUntil) {
    const left = Math.round((Date.parse(e.validUntil) - Date.parse(today)) / 864e5);
    end = `ينتهي ${dayText(e.validUntil)} · ${left < 0 ? 'انتهى' : left === 0 ? 'آخر يوم اليوم' : left === 1 ? 'باقي يوم' : left === 2 ? 'باقي يومين' : `باقي ${left} أيام`}`;
  }
  return `عرض ${from}: ${start} · ${end}`;
}
