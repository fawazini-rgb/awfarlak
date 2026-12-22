-- 0034 (Fawaz 2026-12-22):
-- 1) set_product_images: the Instagram image step puts a photo, cropped from the store's own offer post, on products
--    that have none. It never replaces an existing photo.
-- 2) store_counts_fast counts only what a store page can show: listings in stock and filed in a category.
--    (KDD showed "151 products" while its page showed one, because 150 were not filed yet.)
create or replace function public.set_product_images(p_token text, p_rows jsonb)
returns int
language plpgsql security definer set search_path = public, extensions as $$
declare r jsonb; n int := 0; c int;
begin
  if not exists (select 1 from ingest_secrets where name = 'collector'
                 and token_hash = encode(digest(p_token, 'sha256'), 'hex')) then
    raise exception 'bad token';
  end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    if (r->>1) !~ '^https://raw\.githubusercontent\.com/fawazini-rgb/awfarlak/images/' then continue; end if;
    update products set image_url = r->>1 where id = (r->>0)::bigint and image_url is null;
    get diagnostics c = row_count;
    n := n + c;
  end loop;
  return n;
end $$;
revoke all on function public.set_product_images from public;
grant execute on function public.set_product_images to anon, authenticated;

drop materialized view if exists public.store_counts_fast;
create materialized view public.store_counts_fast as
select l.store_id,
       count(*) filter (where lp.in_stock and p.gpt_id is not null)::int as listings,
       max(lp.observed_at) as updated
from public.listings l
join public.products p on p.id = l.product_id
left join public.latest_prices lp on lp.listing_id = l.id and not lp.shareholder_only
group by l.store_id
with no data;
create unique index if not exists store_counts_fast_pk on public.store_counts_fast (store_id);
grant select on public.store_counts_fast to anon, authenticated;
notify pgrst, 'reload schema';
