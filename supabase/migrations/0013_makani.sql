-- Makani Foods (makanifoods.com), frozen food store, read from its public Shopify catalogue. 2026-12-20.
insert into public.stores (id, name_ar, name_en, kind, area, website, is_coop) values
  ('makani', 'مكاني فودز', 'Makani Foods', 'online', 'الكويت كلها', 'https://makanifoods.com', false)
on conflict (id) do nothing;
