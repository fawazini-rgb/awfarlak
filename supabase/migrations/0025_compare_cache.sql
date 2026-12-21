-- product_compare is computed from every price on each read: 4-20 s, and the "biggest saving" shelf timed out.
-- Keep a ready copy instead, rebuilt by the collectors after each run (refresh_compare RPC).
create materialized view if not exists public.product_compare_fast as select * from public.product_compare with no data;
create unique index if not exists product_compare_fast_pk on public.product_compare_fast (product_id);
create index if not exists product_compare_fast_saving on public.product_compare_fast (saving_pct desc) where store_count >= 2;
grant select on public.product_compare_fast to anon, authenticated;
create or replace function public.refresh_compare(p_token text)
returns int language plpgsql security definer set search_path = public, extensions set statement_timeout = '10min' as $$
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
  select count(*) into n from public.product_compare_fast;
  return n;
end $$;
revoke all on function public.refresh_compare(text) from public;
grant execute on function public.refresh_compare(text) to anon;
notify pgrst, 'reload schema';
