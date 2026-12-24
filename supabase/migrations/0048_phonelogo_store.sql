-- Phone Logo (فون لوقو), phones shop, non-consumer side. Loaded from Fawaz's agent file (Fawaz 2026-12-24).
insert into public.stores (id, name_ar, name_en, kind, area, website, is_coop) values
  ('phonelogo', 'فون لوقو', 'Phone Logo', 'online', 'الكويت كلها', 'https://phonelogo.com', false)
on conflict (id) do nothing;
