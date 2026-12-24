-- 0050: Sultan Center's catalogue was loaded with English names (2026-12-24), so most of it did not join
-- the same products in other stores. Fawaz's agent ذيب٢ then saved the Arabic names. These listings are
-- removed here and loaded again with the Arabic names, so they join by name and size. Instagram offers stay.
delete from listings where store_id = 'sultan' and url like 'https://www.sultan-center.com/product/%';
