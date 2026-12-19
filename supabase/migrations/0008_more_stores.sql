-- 0008: more hypermarkets found on D4D (Kuwait City and Ahmadi flyers).
insert into public.stores (id, name_ar, name_en, kind, area, website, is_coop) values
  ('grandcosto', 'قراند كوستو',      'Grand Costo',       'hyper',       'الكويت كلها', null, false),
  ('marksave',   'مارك آند سيف',     'Mark & Save',       'hyper',       'الكويت كلها', null, false),
  ('metro',      'مترو هايبرماركت',  'Metro Hypermarket', 'hyper',       'الكويت كلها', null, false),
  ('monoprix',   'مونوبري',          'Monoprix',          'supermarket', 'الكويت كلها', null, false),
  ('super123',   '١٢٣ سوبرماركت',    '123 Supermarket',   'supermarket', 'الأحمدي',     null, false)
on conflict (id) do nothing;
