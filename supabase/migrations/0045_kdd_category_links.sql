-- 0045: 63 KDD listings linked to a category page instead of their product (".../ar/الآيس-كريم"), so each was
-- priced from the first product on that page (all 45 ice creams at 7.200). Removed; kdd.ts now keeps the
-- product id in the address and reads the single piece and the carton of every product. Found 2026-12-23.
delete from listings where store_id = 'kdd' and url in (
  'https://eshop.kddc.com/ar/منتجات-الطهي', 'https://eshop.kddc.com/ar/الألبان',
  'https://eshop.kddc.com/ar/العصائر', 'https://eshop.kddc.com/ar/الآيس-كريم', 'https://eshop.kddc.com/ar/جود-فور-مي');
