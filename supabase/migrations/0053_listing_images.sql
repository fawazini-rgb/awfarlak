-- 0053: photos for products that have none, from the store tables Fawaz's agents saved (2026-12-24).
-- Each row is [store item id or page link, photo address]. A photo a product already has is never replaced.
create or replace function public.set_listing_images(p_token text, p_store text, p_rows jsonb)
returns int
language plpgsql security definer set search_path = public, extensions as $$
declare n int;
begin
  if not exists (select 1 from ingest_secrets where name = 'collector'
                 and token_hash = encode(digest(p_token, 'sha256'), 'hex')) then
    raise exception 'bad token';
  end if;
  with r as (
    select x->>0 as k, x->>1 as img from jsonb_array_elements(p_rows) x where x->>1 like 'https://%'
  ), hit as (
    select distinct on (l.product_id) l.product_id, r.img
      from r join listings l on l.store_id = p_store and (l.external_id = r.k or l.url = r.k)
     order by l.product_id, l.id
  )
  update products p set image_url = hit.img from hit where p.id = hit.product_id and p.image_url is null;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.set_listing_images from public;
grant execute on function public.set_listing_images to anon, authenticated;
notify pgrst, 'reload schema';
