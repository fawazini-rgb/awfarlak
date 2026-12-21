-- Fix fake "99% cheaper" comparisons (Fawaz 2026-12-21, Sebamed wipes): a store that gives no count in
-- its names (Drops) has its pack stored as "1 piece". When such an offer costs about the same as a
-- counted pack of the same product (within 2x), it is the same pack: use that count.
-- Then, like the app's dropOutliers(), prices more than 3x apart are not a real saving.
create or replace view public.product_compare with (security_invoker = true) as
with raw as (
  select l.product_id, l.store_id, l.qty, l.pack_count, lp.price, lp.deal
    from listings l
    join latest_prices lp on lp.listing_id = l.id and lp.in_stock and not lp.shareholder_only
    left join listing_avg30 a on a.listing_id = l.id
   where not ((lp.was_price is not null or lp.deal is not null) and a.n > 1 and lp.price >= a.avg_price * 0.995)
), cur as (
  select r.product_id, r.store_id, r.price,
         r.price / (r.qty * case when r.qty = 1 and r.pack_count = 1 then coalesce((
             select max(o.pack_count) from raw o
              where o.product_id = r.product_id and o.qty = 1 and o.pack_count > 1
                and r.price between o.price / 2 and o.price * 2), 1) else r.pack_count end
           * case when r.deal = 'b1g1' then 2 else 1 end) as unit_price
    from raw r
)
select product_id,
       count(distinct store_id)                                    as store_count,
       -- More than 3x apart means a wrong size on one side: like the app, trust the dearer price.
       case when max(unit_price) <= 3 * min(unit_price) then min(unit_price) else max(unit_price) end as min_unit,
       max(unit_price)                                             as max_unit,
       case when max(unit_price) <= 3 * min(unit_price) then (array_agg(price order by unit_price))[1]
            else (array_agg(price order by unit_price desc))[1] end as min_price,
       case when max(unit_price) <= 3 * min(unit_price) then (array_agg(store_id order by unit_price))[1]
            else (array_agg(store_id order by unit_price desc))[1] end as cheapest_store,
       case when max(unit_price) > 0 and max(unit_price) <= 3 * min(unit_price)
            then round(100 * (1 - min(unit_price) / max(unit_price))) else 0 end as saving_pct
  from cur
 group by product_id;
grant select on public.product_compare to anon, authenticated;
-- Fawaz 2026-12-21: show Mumzworld under its Arabic name.
update public.stores set name_ar = 'عالم الأمهات' where id = 'mumzworld';
