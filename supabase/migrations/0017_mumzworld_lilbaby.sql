-- Mumzworld (Kuwait) and Lil'Baby: baby food, milk, diapers and care, read from their sitemaps. 2026-12-20.
insert into public.stores (id, name_ar, name_en, kind, area, website, is_coop) values
  ('mumzworld', 'ممزورلد', 'Mumzworld', 'online', 'الكويت كلها', 'https://www.mumzworld.com/kw-ar', false),
  ('lilbaby', 'للبيبي', 'Lil''Baby', 'online', 'الكويت كلها', 'https://lil-baby.com', false)
on conflict (id) do nothing;
