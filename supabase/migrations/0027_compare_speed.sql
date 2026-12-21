-- product_compare compared every price with every other price (a subquery per row over all rows):
-- minutes for 75k products. Same result, one pass: each product's counted packs are gathered once.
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
  select p.product_id, p.store_id, p.price,
         p.price / (p.qty * case when p.qty = 1 and p.pack_count = 1 then coalesce((
             select max(p.counted[k][1]) from generate_subscripts(p.counted, 1) k
              where p.price between p.counted[k][2] / 2 and p.counted[k][2] * 2), 1) else p.pack_count end
           * case when p.deal = 'b1g1' then 2 else 1 end) as unit_price
    from packs p
)
select product_id,
       count(distinct store_id)                                    as store_count,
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
alter function public.refresh_compare(text) set lock_timeout = '2min';
