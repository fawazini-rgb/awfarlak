-- 0007: compare the same product across stores.
-- 1) merge_products: the matcher (scripts/match) joins duplicates of one product from different stores.
-- 2) product_compare: cheapest and dearest current price per product, for cards and the home page.
-- 3) Fixes phones and screens whose "5G" / "256GB" was read as a weight.

create or replace function public.merge_products(p_token text, p_pairs jsonb)
returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  pr jsonb;
  v_keep bigint;
  v_drop bigint;
  n_merged int := 0; n_skip int := 0;
begin
  if not exists (select 1 from ingest_secrets where name = 'collector'
                 and token_hash = encode(digest(p_token, 'sha256'), 'hex')) then
    raise exception 'bad token';
  end if;
  for pr in select * from jsonb_array_elements(p_pairs) loop
    v_keep := (pr->>0)::bigint;
    v_drop := (pr->>1)::bigint;
    -- Only join products that no store sells twice, so no price is lost.
    if v_keep = v_drop
       or not exists (select 1 from products where id = v_keep)
       or not exists (select 1 from products where id = v_drop)
       or exists (select 1 from listings a join listings b on a.store_id = b.store_id
                   where a.product_id = v_keep and b.product_id = v_drop) then
      n_skip := n_skip + 1;
      continue;
    end if;
    update listings set product_id = v_keep where product_id = v_drop;
    update product_ratings set product_id = v_keep where product_id = v_drop
      and not exists (select 1 from product_ratings r where r.product_id = v_keep and r.user_id = product_ratings.user_id);
    update price_alerts set product_id = v_keep where product_id = v_drop
      and not exists (select 1 from price_alerts r where r.product_id = v_keep and r.user_id = price_alerts.user_id);
    update products k set image_url = coalesce(k.image_url, d.image_url)
      from products d where k.id = v_keep and d.id = v_drop;
    delete from products where id = v_drop;
    n_merged := n_merged + 1;
  end loop;
  return jsonb_build_object('merged', n_merged, 'skipped', n_skip);
end $$;

revoke all on function public.merge_products from public;
grant execute on function public.merge_products to anon, authenticated;

-- Current prices per product. A price counts only if it is live, in stock, not shareholder-only,
-- and not a fake deal (a "was" price while the price is not below the 30-day average).
create or replace view public.product_compare with (security_invoker = true) as
with cur as (
  select l.product_id, l.store_id, lp.price,
         lp.price / (l.qty * l.pack_count * case when lp.deal = 'b1g1' then 2 else 1 end) as unit_price
    from listings l
    join latest_prices lp on lp.listing_id = l.id and lp.in_stock and not lp.shareholder_only
    left join listing_avg30 a on a.listing_id = l.id
   where not ((lp.was_price is not null or lp.deal is not null) and a.n > 1 and lp.price >= a.avg_price * 0.995)
)
select product_id,
       count(distinct store_id)                                    as store_count,
       min(unit_price)                                             as min_unit,
       max(unit_price)                                             as max_unit,
       (array_agg(price order by unit_price))[1]                   as min_price,
       (array_agg(store_id order by unit_price))[1]                as cheapest_store,
       case when max(unit_price) > 0
            then round(100 * (1 - min(unit_price) / max(unit_price))) else 0 end as saving_pct
  from cur
 group by product_id;
grant select on public.product_compare to anon, authenticated;

-- Devices are sold by the piece.
update products set unit = 'pc'
 where unit <> 'pc'
   and name_ar ~* '(هاتف|جوال|ايفون|آيفون|iphone|galaxy|جالكسي|لابتوب|laptop|تابلت|ايباد|تلفزيون|شاشة|سماعة|جيجا|واط|بوصة|5g|4g)';
update listings l set qty = 1, pack_count = 1
  from products p
 where p.id = l.product_id and p.unit = 'pc' and l.qty < 1
   and p.name_ar ~* '(هاتف|جوال|ايفون|آيفون|iphone|galaxy|جالكسي|لابتوب|laptop|تابلت|ايباد|تلفزيون|شاشة|سماعة|جيجا|واط|بوصة|5g|4g)';
