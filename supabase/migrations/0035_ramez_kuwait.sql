-- 0035 (Fawaz 2026-12-22): Ramez prices came from @ramezshopping, which is Ramez Bahrain. Its listings are removed
-- (Bahraini prices break rules 1 and 2) and the products only it sold go too. Kuwait's account @ramezkwt is read from now on.
create temp table ramez_only as
select l.product_id from listings l where l.store_id = 'ramez'
except
select l.product_id from listings l where l.store_id <> 'ramez';
delete from listings where store_id = 'ramez';
delete from products p using ramez_only r where p.id = r.product_id;
update stores set website = 'https://www.instagram.com/ramezkwt/' where id = 'ramez';
