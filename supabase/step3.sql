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
-- Flyer offers from D4D (Jahra): new stores and the date each offer ends.
insert into public.stores (id, name_ar, name_en, kind, area, website, is_coop) values
  ('grand',     'قراند هايبر',      'Grand Hyper',      'hyper',       'الكويت كلها', null, false),
  ('hypermax',  'هايبر ماكس',       'Hypermax',         'hyper',       'الكويت كلها', null, false),
  ('oncost',    'أون كوست',         'Oncost',           'hyper',       'الكويت كلها', null, false),
  ('cityhyper', 'سيتي هايبرماركت',  'City Hypermarket', 'hyper',       'الكويت كلها', null, false),
  ('xcite',     'إكسايت الغانم',    'X-cite',           'electronics', 'الكويت كلها', null, false),
  ('best',      'بيست اليوسفي',     'Best Al-Yousifi',  'electronics', 'الكويت كلها', null, false),
  ('gulfmart',  'قلف مارت',         'Gulfmart',         'hyper',       'الكويت كلها', null, false),
  ('mango',     'مانجو هايبر',      'Mango Hypermarket','hyper',       'الكويت كلها', null, false)
on conflict (id) do nothing;

alter table public.price_observations add column if not exists valid_until date;

-- Same as 0004, plus valid_until for flyer offers.
create or replace function public.ingest_items(p_token text, p_store text, p_items jsonb)
returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  it jsonb; v_key text; v_product bigint; v_listing bigint; v_price numeric; v_old numeric; v_until date; v_last record;
  n_ins int := 0; n_ref int := 0; n_skip int := 0;
begin
  if not exists (select 1 from ingest_secrets where name = 'collector'
                 and token_hash = encode(digest(p_token, 'sha256'), 'hex')) then
    raise exception 'bad token';
  end if;
  if not exists (select 1 from stores where id = p_store) then raise exception 'unknown store'; end if;

  for it in select * from jsonb_array_elements(p_items) loop
    v_price := nullif(it->>'price', '')::numeric;
    v_old := nullif(it->>'old_price', '')::numeric;
    v_until := nullif(it->>'valid_until', '')::date;
    if v_price is null or v_price <= 0 or v_price > 5000 or (v_old is not null and v_price < v_old * 0.2)
       or (it->>'unit') not in ('kg','L','pc') or (v_until is not null and v_until < current_date) then
      n_skip := n_skip + 1; continue;
    end if;

    v_key := it->>'match_key';
    select id into v_product from products where match_key = v_key;
    if v_product is null then
      insert into products (match_key, name_ar, category, unit, freshness_class, image_url)
      values (v_key, it->>'name', coalesce(it->>'category', 'أخرى'), it->>'unit',
              case when it->>'category' in ('إلكترونيات','منزل وأدوات','أثاث') then 'durable' else 'grocery' end,
              it->>'image')
      returning id into v_product;
    end if;

    insert into listings (store_id, product_id, qty, pack_count, url, external_id)
    values (p_store, v_product, (it->>'qty')::numeric, greatest(coalesce((it->>'pack_count')::int, 1), 1), it->>'url', it->>'external_id')
    on conflict (store_id, product_id, qty, pack_count) do update set url = excluded.url, external_id = coalesce(excluded.external_id, listings.external_id)
    returning id into v_listing;

    select id, price, was_price, in_stock into v_last from price_observations
     where listing_id = v_listing and status = 'live' and not shareholder_only
     order by observed_at desc limit 1;

    if v_last.id is not null and v_last.price = v_price and v_last.was_price is not distinct from v_old
       and v_last.in_stock = coalesce((it->>'in_stock')::boolean, true) then
      update price_observations set observed_at = now(), valid_until = coalesce(v_until, valid_until) where id = v_last.id;
      n_ref := n_ref + 1;
    else
      insert into price_observations (listing_id, price, was_price, in_stock, source, valid_until)
      values (v_listing, v_price, v_old, coalesce((it->>'in_stock')::boolean, true), 'web', v_until);
      n_ins := n_ins + 1;
    end if;
  end loop;

  insert into ingest_runs (store_id, items, inserted, refreshed, skipped)
  values (p_store, jsonb_array_length(p_items), n_ins, n_ref, n_skip);
  return jsonb_build_object('inserted', n_ins, 'refreshed', n_ref, 'skipped', n_skip);
end $$;
revoke all on function public.ingest_items from public;
grant execute on function public.ingest_items to anon, authenticated;
