-- Saad Al-Abdullah co-op (Jahra governorate), read from its Instagram offers. 2026-12-20.
insert into public.stores (id, name_ar, name_en, kind, area, website, is_coop) values
  ('coop-saad', 'جمعية سعد العبدالله', 'Saad Al-Abdullah Co-op', 'coop', 'الجهراء', null, true)
on conflict (id) do nothing;
