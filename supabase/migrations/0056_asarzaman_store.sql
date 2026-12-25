-- سوق أسعار زمان المركزي (Jahra branch, 24 hours), added by Fawaz 2026-12-25. Prices come from its Instagram
-- @asarzmaan through the official Graph API (ig-accounts.json). Its TikTok is not read: no official API for that.
insert into public.stores (id, name_ar, name_en, kind, area, website, is_coop) values
  ('asarzaman', 'أسعار زمان', 'Asar Zaman', 'supermarket', 'الجهراء', 'https://www.instagram.com/asarzmaan/', false)
on conflict (id) do nothing;
