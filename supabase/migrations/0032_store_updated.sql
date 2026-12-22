-- Fawaz 2026-12-22: show the last price update time under each world and beside the markets row.
-- The ready store counts now also keep each store's newest price time. Filled by refresh_compare after each collect.
drop materialized view if exists public.store_counts_fast;
create materialized view public.store_counts_fast as
select l.store_id, count(*)::int as listings, max(o.last_at) as updated
from public.listings l
left join (select listing_id, max(observed_at) as last_at from public.price_observations group by listing_id) o on o.listing_id = l.id
group by l.store_id
with no data;
create unique index if not exists store_counts_fast_pk on public.store_counts_fast (store_id);
grant select on public.store_counts_fast to anon, authenticated;
notify pgrst, 'reload schema';
