# Awfrlkom · أوفر لكم

تطبيق عام لمقارنة الأسعار في الكويت: يقارن نفس المنتج بين المتاجر بالدينار الكويتي، ويحسب سعر الوحدة عشان يكشف العروض الوهمية.

- القرارات: [docs/decisions.md](docs/decisions.md)
- النموذج الأولي (HTML): [prototype/index.html](prototype/index.html)

## التقنيات
Expo SDK 58 + Expo Router (iOS وAndroid والويب بكود واحد)، وSupabase (قاعدة البيانات، الدخول بـ Apple/Google، تخزين الصور).

## التشغيل
```bash
npm install
cp .env.example .env      # حط رابط مشروع Supabase والمفتاح العام (anon)
npm run web               # أو: npx expo start
npm test                  # اختبارات حساب الأسعار والبحث
npm run typecheck
```
بدون ملف `.env` التطبيق يشتغل على بيانات تجريبية.

## قاعدة البيانات
- `supabase/migrations/0001_init.sql`: الجداول، قواعد الحماية (RLS)، تعليق الأسعار الشاذة، النقاط، حذف الحساب، وحاوية الصور الخاصة.
- `supabase/seed.sql`: المتاجر وقاموس اللهجة المبدئي.

شغّلهم من Supabase → SQL Editor بالترتيب، أو بـ `supabase db push`.

## الهيكل
```
src/app/            الشاشات: البحث، المقارنة (product/[id])، الإعدادات
src/lib/pricing.ts  سعر الوحدة، العروض الوهمية، صلاحية الأسعار، الترتيب
src/lib/search.ts   البحث بالعربي والإنجليزي واللهجة والأخطاء الإملائية
src/lib/data.ts     جلب البيانات من Supabase (أو البيانات التجريبية)
```
