-- Stores Fawaz chose (no prices: real prices come from users, official feeds and allowed reads).
insert into public.stores (id, name_ar, name_en, kind, area, website, is_coop) values
  ('sultan',     'مركز سلطان',   'The Sultan Center', 'supermarket', 'الكويت كلها', null, false),
  ('lulu',       'لولو',         'Lulu Hypermarket',  'hyper',       'الكويت كلها', 'https://gcc.luluhypermarket.com/en-kw', false),
  ('carrefour',  'كارفور',       'Carrefour',         'hyper',       'الكويت كلها', 'https://www.carrefourkuwait.com', false),
  ('citycentre', 'سيتي سنتر',    'City Centre',       'hyper',       'الكويت كلها', null, false),
  ('talabat',    'طلبات مارت',   'talabat mart',      'delivery',    'الكويت كلها', 'https://www.talabat.com/kuwait', false),
  ('truevalue',  'ترو فاليو',    'True Value',        'home',        'الكويت كلها', null, false),
  ('abyat',      'أبيات',        'Abyat',             'home',        'الكويت كلها', null, false),
  ('ikea',       'إيكيا',        'IKEA',              'home',        'الكويت كلها', null, false),
  ('centrepoint','سنتربوينت',    'Centrepoint',       'general',     'الكويت كلها', null, false),
  ('noon',       'نون',          'noon',              'online',      'الكويت كلها', null, false),
  ('amazon',     'أمازون',       'Amazon',            'online',      'الكويت كلها', null, false),
  ('ananinja',   'أنا نينجا',    'Ana Ninja',         'delivery',    'الكويت كلها', 'https://ananinja.com/kw', false),
  ('nader',      'سوق النادر',   'Al-Nader',          'market',      'الجهراء',      'https://www.al-nader.com/ar/shop', false),
  ('aish',       'سوق العايش',   'Souq Al-Aish',      'market',      'الكويت كلها', null, false),
  ('maqadhe',    'مقاضي',        'Maqadhe',           'online',      'الكويت كلها', 'https://maqadhe.com', false),
  ('sheeel',     'شيل',          'Sheeel',            'online',      'الكويت كلها', 'https://www.sheeel.com', false),
  ('ramez',      'أسواق رامز',   'Ramez',             'hyper',       'الكويت كلها', 'https://ramezshopping.com', false),
  ('coop-jahra', 'جمعية الجهراء', 'Jahra Co-op',       'coop',        'الجهراء',      null, true),
  ('coop-oyoun', 'جمعية العيون',  'Al-Oyoun Co-op',    'coop',        'الجهراء',      null, true)
on conflict (id) do nothing;

insert into public.dialect_terms (term, canonical, approved) values
  ('دياي','دجاج',true),('كلينكس','مناديل',true),('جاي','شاي',true),('عيش','ارز',true),
  ('ماي','ماء',true),('كلاس','كوب',true),('pepsi','بيبسي',true)
on conflict (term) do nothing;
