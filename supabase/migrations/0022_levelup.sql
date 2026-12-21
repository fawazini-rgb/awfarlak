-- Level Up (level-up.gg), Kuwaiti gaming store, Shopify catalogue (Fawaz 2026-12-21).
insert into public.stores (id, name_ar, name_en, kind, area, website, is_coop) values
  ('levelup', 'ليفل أب', 'Level Up', 'online', 'الكويت كلها', 'https://level-up.gg/ar', false)
on conflict (id) do nothing;
