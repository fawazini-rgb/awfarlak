-- Step 3 (paste once): faster Arabic search + remove Carrefour (Fawaz's request).
delete from public.stores where id = 'carrefour';
-- Search that ignores hamza forms, taa marbuta and alif maqsura (أرز = ارز, قهوة = قهوه).
alter table public.products add column if not exists search_norm text
  generated always as (translate(lower(coalesce(name_ar,'') || ' ' || coalesce(name_en,'') || ' ' || coalesce(brand,'') || ' ' || coalesce(gtin,'') || ' ' || coalesce(model_no,'')), 'أإآةى', 'اااهي')) stored;
create index if not exists products_search_norm_trgm on public.products using gin (search_norm gin_trgm_ops);

-- Cheapest current unit price per product (no delivery), for the search list.
create or replace view public.product_best with (security_invoker = true) as
select l.product_id,
       min(lp.price / (l.qty * l.pack_count * case when lp.deal = 'b1g1' then 2 else 1 end)) as best_unit_price,
       count(distinct l.store_id) as store_count
  from public.listings l
  join public.latest_prices lp on lp.listing_id = l.id and not lp.shareholder_only and lp.in_stock
 group by l.product_id;
grant select on public.product_best to anon, authenticated;
