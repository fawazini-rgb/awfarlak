-- All-categories rule (Fawaz 2026-12-21): Abyat (home, tools, appliances) and Blink (electronics, gaming).
insert into public.stores (id, name_ar, name_en, kind, area, website, is_coop) values
  ('abyat', 'أبيات', 'Abyat', 'online', 'الكويت كلها', 'https://www.abyat.com/kw/ar', false),
  ('blink', 'بلنك', 'Blink', 'online', 'الكويت كلها', 'https://www.blink.com.kw', false)
on conflict (id) do nothing;
