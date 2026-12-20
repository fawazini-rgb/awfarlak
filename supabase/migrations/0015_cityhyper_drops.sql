-- City Hypermarket and Drops, read from their sitemaps (schema.org product data). 2026-12-20.
insert into public.stores (id, name_ar, name_en, kind, area, website, is_coop) values
  ('cityhyper', 'سيتي هايبر', 'City Hypermarket', 'hyper', 'الكويت كلها', 'https://www.cityhyper.com', false),
  ('drops', 'دروبس', 'Drops', 'delivery', 'الكويت كلها', 'https://drops.me', false)
on conflict (id) do nothing;
