-- 0051: a ready copy of every store's in-stock items, so a store page opens in one quick read
-- (Fawaz 2026-12-24: store pages took 20+ s and Al-Nader showed only 120 of its 1,286 products).
-- Rebuilt with the other ready copies by refresh_compare after each collector run.
create materialized view if not exists public.store_cards_fast as
select l.id, l.store_id, l.product_id, lp.price, lp.was_price,
       p.gpt_path, p.tags, p.search_norm, p.match_key
  from public.listings l
  join public.latest_prices lp on lp.listing_id = l.id and lp.in_stock and not lp.shareholder_only
  join public.products p on p.id = l.product_id
with no data;
create unique index if not exists store_cards_fast_pk on public.store_cards_fast (id);
create index if not exists store_cards_fast_store_price on public.store_cards_fast (store_id, price);
create index if not exists store_cards_fast_gpt on public.store_cards_fast using gin (gpt_path);
create index if not exists store_cards_fast_tags on public.store_cards_fast using gin (tags);
grant select on public.store_cards_fast to anon, authenticated;

create or replace function public.refresh_compare(p_token text)
returns int language plpgsql security definer set search_path = public, extensions set statement_timeout = '10min' set lock_timeout = '2min' as $$
declare n int; v text;
begin
  if not exists (select 1 from ingest_secrets where name = 'collector'
                 and token_hash = encode(digest(p_token, 'sha256'), 'hex')) then
    raise exception 'bad token';
  end if;
  foreach v in array array['product_compare_fast', 'product_cards_fast', 'store_counts_fast', 'store_cards_fast'] loop
    if (select ispopulated from pg_matviews where schemaname = 'public' and matviewname = v) then
      execute format('refresh materialized view concurrently public.%I', v);
    else
      execute format('refresh materialized view public.%I', v);
    end if;
  end loop;
  select count(*) into n from public.product_cards_fast;
  return n;
end $$;
notify pgrst, 'reload schema';
