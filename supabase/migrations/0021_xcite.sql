-- Xcite (Alghanim Electronics, Kuwait), read from its sitemap under the all-categories rule (Fawaz 2026-12-21).
insert into public.stores (id, name_ar, name_en, kind, area, website, is_coop) values
  ('xcite', 'اكسايت', 'Xcite', 'online', 'الكويت كلها', 'https://www.xcite.com/ar-KW', false)
on conflict (id) do nothing;
