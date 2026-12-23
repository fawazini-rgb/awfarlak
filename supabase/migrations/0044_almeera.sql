-- Al Meera Hypermarket (الميرة هايبر ماركت), read from its Instagram offers (@almeera_hypermarket). Fawaz 2026-12-23.
insert into public.stores (id, name_ar, name_en, kind, area, website, is_coop) values
  ('almeera', 'الميرة هايبر ماركت', 'Al Meera Hypermarket', 'hyper', 'الكويت كلها', 'https://www.instagram.com/almeera_hypermarket/', false)
on conflict (id) do nothing;
