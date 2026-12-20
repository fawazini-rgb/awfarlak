-- Makani's Arabic names have no brand, so the matcher joined some of them to other brands' products
-- (e.g. Meliha milk shown as Almarai). Remove Makani's listings; the collector reloads them with the brand in the name.
begin;
delete from public.listings where store_id = 'makani';
delete from public.products p where not exists (select 1 from public.listings l where l.product_id = p.id);
commit;
select count(*) as makani_left from public.listings where store_id = 'makani';
