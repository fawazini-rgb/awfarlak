-- 0053, part 1: the comparison of 0052, same results, in one pass. 0052 looked every product up one by one
-- (84,000 random reads), so the rebuild overloaded the live database (2026-12-24). Now a product is looked up
-- only when its size is in doubt (about 130).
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
), cur as materialized (
  select p.product_id, p.store_id, p.price, p.qty, p.pack_count,
         p.price / (p.qty * case when p.qty = 1 and p.pack_count = 1 then coalesce((
             select max(p.counted[k][1]) from generate_subscripts(p.counted, 1) k
              where p.price between p.counted[k][2] / 2 and p.counted[k][2] * 2), 1) else p.pack_count end
           * case when p.deal = 'b1g1' then 2 else 1 end) as unit_price
    from packs p
), marked as (
  select c.*, min(unit_price) over w as lo, max(unit_price) over w as hi, min(price) over w as plo, max(price) over w as phi,
         min(qty) over w as qlo, max(qty) over w as qhi, max(pack_count) over w as pk, array_agg(unit_price) over w as units,
         array_agg(price / unit_price) over w as sizes
    from cur c window w as (partition by product_id)
), judged as (
  select m.product_id, m.store_id, m.price,
         case when m.hi <= 3 * m.lo then true
              when m.phi <= 1.5 * m.plo then true
              when cardinality(m.units) >= 3 then m.unit_price between mid.v / 3 and mid.v * 3
              when m.qlo = m.qhi and m.pk = 1 and m.qlo <> 1 then m.unit_price = m.lo
              else m.unit_price = m.hi end as keep,
         case when m.hi > 3 * m.lo and m.phi <= 1.5 * m.plo then m.price / coalesce(own.size, sz.v) else m.unit_price end as unit_price
    from marked m
    -- "offset 0" keeps each of these from running for products without a gap.
    left join lateral (select (array_agg(u order by u))[cardinality(m.units) / 2 + 1] as v from unnest(m.units) u
                        where m.hi > 3 * m.lo offset 0) mid on true
    left join lateral (select (array_agg(u order by u))[cardinality(m.sizes) / 2 + 1] as v from unnest(m.sizes) u
                        where m.hi > 3 * m.lo offset 0) sz on true
    left join lateral (select nullif(k.m[1]::numeric * k.m[2]::numeric, 0) as size
                         from (select regexp_match(p.match_key, '\|([0-9.]+)(?:kg|L|pc)x([0-9]+)$') as m
                                 from products p where p.id = m.product_id) k
                        where m.hi > 3 * m.lo and m.phi <= 1.5 * m.plo offset 0) own on true
)
select product_id,
       count(distinct store_id)                                                            as store_count,
       min(unit_price) filter (where keep)                                                 as min_unit,
       max(unit_price) filter (where keep)                                                 as max_unit,
       (array_agg(price order by unit_price, price) filter (where keep))[1]                as min_price,
       (array_agg(store_id order by unit_price, price) filter (where keep))[1]             as cheapest_store,
       case when max(unit_price) filter (where keep) > 0
            then round(100 * (1 - min(unit_price) filter (where keep) / max(unit_price) filter (where keep))) else 0 end as saving_pct
  from judged
 group by product_id;

-- 0053, part 2: photos for products that have none, from the store tables Fawaz's agents saved (2026-12-24).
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
