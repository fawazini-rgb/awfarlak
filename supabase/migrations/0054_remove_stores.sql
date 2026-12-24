-- 0054 (given to Fawaz as step55.sql): remove whole stores with all their products (Fawaz 2026-12-25: Drops, Ana Ninja, Mumzworld, Lil Baby,
-- Gulf Mart, from both worlds). Called in small chunks from remove-stores.yml so the database is not overloaded
-- (Supabase Disk IO warning 2026-12-24) and no call runs into the 20 s statement limit.

-- Deletes up to p_limit of the store's listings (their price history goes with them). When none are left it
-- deletes the store row itself and returns -1.
create or replace function public.remove_store_chunk(p_token text, p_store text, p_limit int default 1000)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare n int;
begin
  if not exists (select 1 from ingest_secrets where name = 'collector'
                 and token_hash = encode(digest(p_token, 'sha256'), 'hex')) then raise exception 'bad token'; end if;
  delete from listings where id in (select id from listings where store_id = p_store limit least(p_limit, 5000));
  get diagnostics n = row_count;
  if n = 0 then
    delete from stores where id = p_store;
    return -1;
  end if;
  return n;
end $$;
revoke all on function public.remove_store_chunk(text, text, int) from public;
grant execute on function public.remove_store_chunk(text, text, int) to anon, authenticated;

-- Deletes up to p_limit products that no store sells any more (left behind by the removed stores), except
-- p_keep (the Kuwait price index basket keeps its products).
create or replace function public.delete_orphan_products(p_token text, p_keep bigint[], p_limit int default 1000)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare n int;
begin
  if not exists (select 1 from ingest_secrets where name = 'collector'
                 and token_hash = encode(digest(p_token, 'sha256'), 'hex')) then raise exception 'bad token'; end if;
  delete from products where id in (
    select p.id from products p
     where not exists (select 1 from listings l where l.product_id = p.id)
       and not (p.id = any(coalesce(p_keep, '{}')))
     limit least(p_limit, 5000));
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.delete_orphan_products(text, bigint[], int) from public;
grant execute on function public.delete_orphan_products(text, bigint[], int) to anon, authenticated;
