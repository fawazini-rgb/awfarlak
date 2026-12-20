-- Diapers were sized by the baby's weight ("+17 كجم") instead of by count. The collector now counts them;
-- remove the old kilo-based diaper listings so the next run reloads them by count. 2026-12-20.
begin;
delete from public.listings l using public.products p
 where l.product_id = p.id and p.unit = 'kg' and p.name_ar ~ '(حفاض|diaper|nappies)';
delete from public.products p where not exists (select 1 from public.listings l where l.product_id = p.id);
commit;
