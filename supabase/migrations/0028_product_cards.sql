-- Speed (fixed rule 4, Fawaz 2026-12-21: "أسرع من الطلقة"): every product card needed 4 calls (compare,
-- listings, latest prices, 30-day averages) and the hot-deals shelf scanned every price on each visit (3 s).
-- One ready table per product instead, rebuilt with the comparison after each collection.
create materialized view if not exists public.product_cards_fast as
with deal as (
  select distinct on (l.product_id)
         l.product_id, l.store_id as deal_store, lp.price as deal_price, lp.was_price as deal_was,
         round(100 * (1 - lp.price / lp.was_price))::int as deal_pct, lp.observed_at as deal_at
    from latest_prices lp
    join listings l on l.id = lp.listing_id
    left join listing_avg30 a on a.listing_id = lp.listing_id
   where lp.was_price is not null and lp.was_price > 0 and lp.in_stock and not lp.shareholder_only
     and lp.observed_at > now() - interval '14 days'
     and round(100 * (1 - lp.price / lp.was_price)) between 5 and 85
     and not (a.n >= 2 and lp.price >= a.avg_price * 0.995)
   order by l.product_id, (1 - lp.price / lp.was_price) desc
), sold as (
  select product_id, array_agg(distinct store_id) as stores from listings group by product_id
)
select s.product_id, s.stores, c.store_count, c.min_unit, c.max_unit, c.min_price, c.cheapest_store, c.saving_pct,
       d.deal_store, d.deal_price, d.deal_was, d.deal_pct, d.deal_at
  from sold s
  left join product_compare c on c.product_id = s.product_id
  left join deal d on d.product_id = s.product_id
with no data;
create unique index if not exists product_cards_fast_pk on public.product_cards_fast (product_id);
create index if not exists product_cards_fast_deals on public.product_cards_fast (deal_pct desc) where deal_pct is not null;
create index if not exists product_cards_fast_saving on public.product_cards_fast (saving_pct desc) where store_count >= 2;
grant select on public.product_cards_fast to anon, authenticated;
create or replace function public.refresh_compare(p_token text)
returns int language plpgsql security definer set search_path = public, extensions set statement_timeout = '10min' set lock_timeout = '2min' as $$
declare n int;
begin
  if not exists (select 1 from ingest_secrets where name = 'collector'
                 and token_hash = encode(digest(p_token, 'sha256'), 'hex')) then
    raise exception 'bad token';
  end if;
  if (select ispopulated from pg_matviews where schemaname = 'public' and matviewname = 'product_compare_fast') then
    refresh materialized view concurrently public.product_compare_fast;
  else
    refresh materialized view public.product_compare_fast;
  end if;
  if (select ispopulated from pg_matviews where schemaname = 'public' and matviewname = 'product_cards_fast') then
    refresh materialized view concurrently public.product_cards_fast;
  else
    refresh materialized view public.product_cards_fast;
  end if;
  select count(*) into n from public.product_cards_fast;
  return n;
end $$;
notify pgrst, 'reload schema';
