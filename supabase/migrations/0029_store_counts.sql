-- Speed: the stores row and the home numbers counted listings with one call per store (40 calls per visit).
create materialized view if not exists public.store_counts_fast as
select store_id, count(*)::int as listings from public.listings group by store_id
with no data;
create unique index if not exists store_counts_fast_pk on public.store_counts_fast (store_id);
grant select on public.store_counts_fast to anon, authenticated;
create or replace function public.refresh_compare(p_token text)
returns int language plpgsql security definer set search_path = public, extensions set statement_timeout = '10min' set lock_timeout = '2min' as $$
declare n int; v text;
begin
  if not exists (select 1 from ingest_secrets where name = 'collector'
                 and token_hash = encode(digest(p_token, 'sha256'), 'hex')) then
    raise exception 'bad token';
  end if;
  foreach v in array array['product_compare_fast', 'product_cards_fast', 'store_counts_fast'] loop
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
