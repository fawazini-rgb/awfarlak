-- Signed-in users add a price in one call: finds or creates the product (by barcode or
-- model number) and the store listing, then inserts the observation. The guard trigger
-- from 0001 still sets user_id, holds outliers and awards points.
create or replace function public.add_user_price(
  p_code          text,            -- barcode (GTIN) or model number
  p_name_ar       text,
  p_name_en       text,
  p_category      text,
  p_unit          text,            -- 'kg' | 'L' | 'pc'
  p_store_id      text,
  p_qty           numeric,
  p_pack_count    int,
  p_price         numeric,
  p_shareholder   boolean default false,
  p_photo_path    text default null
) returns table (observation_id bigint, status text)
language plpgsql security definer set search_path = public as $$
declare
  v_product bigint;
  v_listing bigint;
  v_is_gtin boolean := p_code ~ '^[0-9]{8,14}$';
begin
  if auth.uid() is null then raise exception 'sign in required'; end if;
  if p_price is null or p_price <= 0 or p_price > 10000 then raise exception 'invalid price'; end if;
  if p_unit not in ('kg','L','pc') then raise exception 'invalid unit'; end if;
  if coalesce(trim(p_code), '') = '' then raise exception 'barcode or model required'; end if;

  select id into v_product from products
   where (v_is_gtin and gtin = p_code) or (not v_is_gtin and model_no = p_code)
   limit 1;
  if v_product is null then
    if coalesce(trim(p_name_ar), '') = '' then raise exception 'name required for a new product'; end if;
    insert into products (gtin, model_no, name_ar, name_en, category, unit, freshness_class)
    values (case when v_is_gtin then p_code end, case when not v_is_gtin then p_code end,
            trim(p_name_ar), nullif(trim(p_name_en), ''), p_category, p_unit,
            case when p_category in ('إلكترونيات','منزل وأدوات','أثاث') then 'durable' else 'grocery' end)
    returning id into v_product;
  end if;

  insert into listings (store_id, product_id, qty, pack_count)
  values (p_store_id, v_product, p_qty, greatest(p_pack_count, 1))
  on conflict (store_id, product_id, qty, pack_count) do update set qty = excluded.qty
  returning id into v_listing;

  return query
  insert into price_observations (listing_id, price, shareholder_only, source, photo_path)
  values (v_listing, p_price, coalesce(p_shareholder, false), 'user', p_photo_path)
  returning id, price_observations.status;
end $$;

revoke all on function public.add_user_price from public, anon;
grant execute on function public.add_user_price to authenticated;
