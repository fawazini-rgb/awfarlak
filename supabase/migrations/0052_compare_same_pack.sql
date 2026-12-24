-- 0052: the comparison shows the real cheapest price (error hunt, Fawaz 2026-12-24).
-- When unit prices of one product were more than 3x apart, the comparison showed the DEAREST store as the
-- cheapest: M&M's 45 g at 14.220 (City Hyper's box of 36) over 0.420 and 0.425. 206 products. Now:
--   * all shelf prices within 1.5x: the same pack with a size read wrongly in one store, compared by shelf price;
--   * three prices or more: those near the middle one count, the odd one out is left out;
--   * two prices for the same single size (250 ml at 0.165 and 4.200): the dear one is a carton, left out;
--   * two prices otherwise: as before, the dearer one (a single can joined to a carton looks "cheap").
-- The app applies the same rule on the product page (dropOutliers in src/lib/pricing.ts).
create or replace view public.product_compare with (security_invoker = true) as
with raw as (
  select l.product_id, l.store_id, l.qty, l.pack_count, lp.price, lp.deal
    from listings l
    join latest_prices lp on lp.listing_id = l.id and lp.in_stock and not lp.shareholder_only
    left join listing_avg30 a on a.listing_id = l.id
   where not ((lp.was_price is not null or lp.deal is not null) and a.n > 1 and lp.price >= a.avg_price * 0.995)
), packs as (
  select r.*, array_agg(array[r.pack_count::numeric, r.price]) filter (where r.qty = 1 and r.pack_count > 1)
                over (partition by r.product_id) as counted
    from raw r
), cur as (
  select p.product_id, p.store_id, p.price, p.qty, p.pack_count,
         p.price / (p.qty * case when p.qty = 1 and p.pack_count = 1 then coalesce((
             select max(p.counted[k][1]) from generate_subscripts(p.counted, 1) k
              where p.price between p.counted[k][2] / 2 and p.counted[k][2] * 2), 1) else p.pack_count end
           * case when p.deal = 'b1g1' then 2 else 1 end) as unit_price
    from packs p
), per as (
  select product_id, count(*) as n, min(unit_price) as lo, max(unit_price) as hi, min(price) as plo, max(price) as phi,
         (array_agg(unit_price order by unit_price))[count(*) / 2 + 1] as mid,
         (array_agg(price / unit_price order by price / unit_price))[count(*) / 2 + 1] as size_mid,
         min(qty) = max(qty) and max(pack_count) = 1 and min(qty) <> 1 as same_single
    from cur group by product_id
), sized as (
  -- The size to compare by when one store's size is wrong: the product's own (its match_key), else the middle one.
  select per.*, coalesce(nullif(k.m[1]::numeric * k.m[2]::numeric, 0), per.size_mid) as size
    from per left join products p on p.id = per.product_id and per.hi > 3 * per.lo and per.phi <= 1.5 * per.plo
    left join lateral (select regexp_match(p.match_key, '\|([0-9.]+)(?:kg|L|pc)x([0-9]+)$') as m) k on true
), kept as (
  select c.product_id, c.store_id, c.price,
         case when s.hi > 3 * s.lo and s.phi <= 1.5 * s.plo then c.price / s.size else c.unit_price end as unit_price
    from cur c join sized s on s.product_id = c.product_id
   where s.hi <= 3 * s.lo or s.phi <= 1.5 * s.plo
      or case when s.n >= 3 then c.unit_price between s.mid / 3 and s.mid * 3
              when s.same_single then c.unit_price = s.lo
              else c.unit_price = s.hi end
), stores as (
  select product_id, count(distinct store_id) as store_count from cur group by product_id
)
select k.product_id,
       s.store_count,
       min(k.unit_price)                                      as min_unit,
       max(k.unit_price)                                      as max_unit,
       (array_agg(k.price order by k.unit_price, k.price))[1]    as min_price,
       (array_agg(k.store_id order by k.unit_price, k.price))[1] as cheapest_store,
       case when max(k.unit_price) > 0 then round(100 * (1 - min(k.unit_price) / max(k.unit_price))) else 0 end as saving_pct
  from kept k join stores s on s.product_id = k.product_id
 group by k.product_id, s.store_count;

-- Product pages look listings up by product; there was no index for it.
create index if not exists listings_product_id_idx on public.listings (product_id);

-- Al-Nader's crunchy Freshly peanut butter was joined to the smooth one (its page checked 2026-12-24).
do $$
declare v bigint;
begin
  select id into v from products where gtin = '6281063881315' or match_key = 'السوداني الفول خشنه زبده فرشلي|0.34kgx1' order by (gtin = '6281063881315') desc nulls last limit 1;
  if v is null then
    insert into products (match_key, gtin, name_ar, category, unit, freshness_class)
    values ('السوداني الفول خشنه زبده فرشلي|0.34kgx1', '6281063881315', 'فرشلي زبدة الفول السوداني خشنة 340 جم', 'مواد غذائية', 'kg', 'grocery') returning id into v;
  end if;
  update listings set product_id = v where id = 597980 and store_id = 'nader' and product_id = 16857
    and not exists (select 1 from listings x where x.store_id = 'nader' and x.product_id = v);
  update product_aliases set product_id = v where key in ('gtin:6281063881315', 'key:السوداني الفول خشنه زبده فرشلي|0.34kgx1') and product_id = 16857;
end $$;

-- D4D was removed as a source (Fawaz 2026-12-20); 44 products still showed its photos.
update products set image_url = null where image_url like 'https://cdn.d4donline.com/%';

notify pgrst, 'reload schema';
