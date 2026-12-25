-- 0057: remove whole kinds of products for good (Fawaz 2026-12-25: all drinks = Google 413 Beverages, all spices =
-- Google 4608 Seasonings & Spices, sauces = the sauce kinds under Google 427, and stock cubes = Google 2423 Soups &
-- Broths whose name says stock; p_name narrows a call to names matching that pattern). Deletes up to p_limit listings whose product is filed under any of p_gpt and
-- remembers them in excluded_items, so the collectors skip them next time. Run after each filing run (new products
-- get their category there), from scripts/maint/remove-categories.ts. Products left with no store are then deleted
-- by delete_orphan_products (0055).
create or replace function public.remove_category_chunk(p_token text, p_gpt int[], p_limit int default 1000, p_name text default null)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare n int; v_ids bigint[];
begin
  if not exists (select 1 from ingest_secrets where name = 'collector'
                 and token_hash = encode(digest(p_token, 'sha256'), 'hex')) then raise exception 'bad token'; end if;
  select array_agg(l.id) into v_ids from (
    select l.id from listings l join products p on p.id = l.product_id
     where p.gpt_path && p_gpt and (p_name is null or p.search_norm ~* p_name) limit least(p_limit, 5000)) l;
  if v_ids is null then return 0; end if;
  insert into excluded_items (store_id, key)
    select store_id, coalesce(external_id, url) from listings
     where id = any(v_ids) and coalesce(external_id, url) is not null
  on conflict do nothing;
  delete from listings where id = any(v_ids);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.remove_category_chunk(text, int[], int, text) from public;
grant execute on function public.remove_category_chunk(text, int[], int, text) to anon, authenticated;
