-- 0049: store items Fawaz removed for good (2026-12-24: all non-consumer Drops products).
-- The collectors read this list and skip these items, so they are not added back on the next read.
create table if not exists public.excluded_items (
  store_id text not null,
  key text not null,            -- the listing's external_id, or its URL when it has none
  added_at timestamptz not null default now(),
  primary key (store_id, key)
);
alter table public.excluded_items enable row level security;
drop policy if exists excluded_items_read on public.excluded_items;
create policy excluded_items_read on public.excluded_items for select using (true);
grant select on public.excluded_items to anon, authenticated;

-- Removes the given listings (their price history goes with them) and remembers them as excluded.
create or replace function public.exclude_listings(p_token text, p_ids bigint[])
returns int language plpgsql security definer set search_path = public, extensions as $$
declare n int;
begin
  if not exists (select 1 from ingest_secrets where name = 'collector'
                 and token_hash = encode(digest(p_token, 'sha256'), 'hex')) then raise exception 'bad token'; end if;
  insert into excluded_items (store_id, key)
    select store_id, coalesce(external_id, url) from listings
     where id = any(p_ids) and coalesce(external_id, url) is not null
  on conflict do nothing;
  delete from listings where id = any(p_ids);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.exclude_listings(text, bigint[]) from public;
grant execute on function public.exclude_listings(text, bigint[]) to anon, authenticated;
