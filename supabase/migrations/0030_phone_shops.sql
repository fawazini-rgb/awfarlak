-- Phone shops (Fawaz 2026-12-21): Mobile 2000, Telefonati, Astore Kuwait. Shopify catalogues, robots.txt allows.
insert into public.stores (id, name_ar, name_en, kind, area, website, is_coop) values
  ('mobile2000', 'موبايل ٢٠٠٠', 'Mobile 2000', 'online', 'الكويت كلها', 'https://mobile2000.com', false),
  ('telefonati', 'تلفوناتي', 'Telefonati', 'online', 'الكويت كلها', 'https://www.telefonati.com', false),
  ('astore', 'أي ستور الكويت', 'Astore Kuwait', 'online', 'الكويت كلها', 'https://astorekw.com', false)
on conflict (id) do nothing;
