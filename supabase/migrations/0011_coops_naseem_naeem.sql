-- Naseem and Naeem co-ops (Jahra area), read from their Instagram offer posts. Fawaz, 2026-12-20.
insert into public.stores (id, name_ar, name_en, kind, area, website, is_coop) values
  ('coop-naseem', 'جمعية النسيم', 'Al-Naseem Co-op', 'coop', 'الجهراء', null, true),
  ('coop-naeem',  'جمعية النعيم', 'Al-Naeem Co-op',  'coop', 'الجهراء', null, true)
on conflict (id) do nothing;
