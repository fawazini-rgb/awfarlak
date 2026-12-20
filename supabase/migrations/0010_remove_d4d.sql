-- Remove everything that came from D4D Online (Fawaz, 2026-12-20: old and inaccurate data).
-- Prices go with their listings (on delete cascade). Then products left with no store at all are removed.
begin;
delete from public.listings where url like 'https://d4donline.com/%';
delete from public.products p where not exists (select 1 from public.listings l where l.product_id = p.id);
commit;
select (select count(*) from public.listings where url like '%d4donline%') as d4d_left,
       (select count(*) from public.listings) as listings,
       (select count(*) from public.products) as products;
