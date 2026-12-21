-- Dairy makers' own shops (Fawaz 2026-12-22): KDD eshop (OpenCart, no robots.txt) and KD Cow (robots.txt allows all).
insert into public.stores (id, name_ar, name_en, kind, area, website, is_coop) values
  ('kdd', 'كي دي دي', 'KDD', 'online', 'الكويت كلها', 'https://eshop.kddc.com/ar/', false),
  ('kdcow', 'كي دي كاو', 'KD Cow', 'online', 'الكويت كلها', 'https://order.kdcow.com/ar', false)
on conflict (id) do nothing;
