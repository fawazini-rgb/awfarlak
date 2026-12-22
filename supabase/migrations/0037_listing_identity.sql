-- 0037: a store item keeps its listing when its size is read better (no stale copies), cleanup of the
-- stale copies left by earlier size fixes, and corrected sizes for single-store items.
create index if not exists listings_store_ext on public.listings (store_id, external_id) where external_id is not null;
create index if not exists listings_store_url on public.listings (store_id, url) where url is not null;

create or replace function public.ingest_items(p_token text, p_store text, p_items jsonb)
returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  it jsonb; v_key text; v_gtin text; v_by_key bigint; v_product bigint; v_listing bigint; v_price numeric; v_old numeric; v_until date; v_last record; v_qty numeric; v_pack int; v_oq numeric; v_op int;
  v_ext text; v_url text; v_sid bigint; v_spid bigint; v_sqty numeric; v_spack int; v_n int;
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
    v_gtin := public.gtin_ok(it->>'gtin');
    v_product := null; v_sid := null; v_spid := null; v_sqty := null; v_spack := null;
    v_ext := nullif(it->>'external_id', ''); v_url := nullif(it->>'url', '');
    -- The store's own item seen before (same id, or same page when it gives no id): it stays the same
    -- listing even when we now read its size better, so no stale copy is left behind with an old price.
    -- Only one earlier match, not seen in the last hour (pages that hold several sizes keep each one).
    if v_ext is not null or v_url is not null then
      select count(*) into v_n from listings
       where store_id = p_store and (case when v_ext is not null then external_id = v_ext else url = v_url end);
      if v_n = 1 then
        select l.id, l.product_id, l.qty, l.pack_count into v_sid, v_spid, v_sqty, v_spack from listings l
         where l.store_id = p_store and (case when v_ext is not null then l.external_id = v_ext else l.url = v_url end)
           and not exists (select 1 from price_observations o where o.listing_id = l.id and o.observed_at > now() - interval '1 hour');
      end if;
    end if;
    -- Same barcode = same product, whatever each store calls it.
    if v_gtin is not null then select id into v_product from products where gtin = v_gtin; end if;
    if v_product is null and v_sid is not null then
      v_product := v_spid;
      if v_gtin is not null then update products set gtin = v_gtin where id = v_product and gtin is null; end if;
      insert into product_aliases (key, product_id) values ('key:' || v_key, v_product) on conflict do nothing;
    end if;
    -- A barcode or name key of a product that was merged into another one (0033) goes to the kept product.
    if v_product is null and v_gtin is not null then select product_id into v_product from product_aliases where key = 'gtin:' || v_gtin; end if;
    if v_product is null then select product_id into v_product from product_aliases where key = 'key:' || v_key; end if;
    if v_product is null then
      select id into v_by_key from products where match_key = v_key;
      v_product := v_by_key;
      if v_product is not null and v_gtin is not null then
        update products set gtin = v_gtin where id = v_product and gtin is null;
      end if;
    end if;
    if v_product is null then
      insert into products (match_key, gtin, name_ar, category, unit, freshness_class, image_url)
      values (v_key, v_gtin, it->>'name', coalesce(it->>'category', 'أخرى'), it->>'unit',
              case when it->>'category' in ('إلكترونيات','منزل وأدوات','أثاث') then 'durable' else 'grocery' end,
              it->>'image')
      returning id into v_product;
    end if;
    v_qty := (it->>'qty')::numeric;
    v_pack := greatest(coalesce((it->>'pack_count')::int, 1), 1);
    -- Same barcode = same pack. A store that gives no size (Drops) takes the size another store gave for it,
    -- so its price is compared pack for pack (Drops showed 0.670 for a 1 piece vs City Hyper's 0.975 for 1 g).
    if v_gtin is not null and v_qty = 1 and v_pack = 1 then
      select qty, pack_count into v_oq, v_op from listings
       where product_id = v_product and store_id <> p_store and not (qty = 1 and pack_count = 1) limit 1;
      if v_oq is not null then v_qty := v_oq; v_pack := v_op; end if;
    end if;
    if v_sid is not null then
      if v_spid <> v_product then
        delete from listings where id = v_sid;            -- now known by its barcode as another product
      elsif (v_sqty, v_spack) is distinct from (round(v_qty, 3), v_pack)
            and not exists (select 1 from listings where store_id = p_store and product_id = v_product
                            and qty = round(v_qty, 3) and pack_count = v_pack) then
        update listings set qty = round(v_qty, 3), pack_count = v_pack where id = v_sid;
        update products p set unit = it->>'unit' where p.id = v_product and p.unit <> it->>'unit'
           and not exists (select 1 from listings x where x.product_id = p.id and x.id <> v_sid);
      end if;
    end if;
    insert into listings (store_id, product_id, qty, pack_count, url, external_id)
    values (p_store, v_product, v_qty, v_pack, it->>'url', it->>'external_id')
    on conflict (store_id, product_id, qty, pack_count) do update set url = excluded.url, external_id = coalesce(excluded.external_id, listings.external_id)
    returning id into v_listing;
    -- "60% off or more" is only shown when we saw this item at (about) the old price before; otherwise the
    -- price stays but the claimed old price is dropped (Sheeel and some flyers show a list price nobody charged).
    if v_old is not null and v_price < v_old * 0.4 and not exists (
         select 1 from price_observations o where o.listing_id = v_listing and o.price >= v_old * 0.9) then
      v_old := null;
    end if;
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


-- Stale copies: the same store item (same id, or same page) under an older size. The copy last seen
-- 2+ days before the newest one is removed. Run in chunks by scripts/maint/fix-listings.ts.
create or replace function public.drop_stale_copies(p_token text, p_limit int default 2000)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare n int;
begin
  if not exists (select 1 from ingest_secrets where name = 'collector'
                 and token_hash = encode(digest(p_token, 'sha256'), 'hex')) then raise exception 'bad token'; end if;
  with k as (
    select l.id, l.store_id, coalesce(l.external_id, l.url) as k from listings l
     where coalesce(l.external_id, l.url) is not null
  ), d as (
    select store_id, k from k group by store_id, k having count(*) > 1
  ), t as (
    select k.id, k.store_id, k.k, (select max(o.observed_at) from price_observations o where o.listing_id = k.id) as t
      from k join d using (store_id, k)
  ), r as (
    select id, t, max(t) over (partition by store_id, k) as newest from t
  )
  delete from listings where id in (select id from r where t < newest - interval '2 days' limit p_limit);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.drop_stale_copies from public;
grant execute on function public.drop_stale_copies to anon;

-- Corrected sizes: rows [{"id": listing id, "qty": n, "pack": n, "unit": "kg|L|pc"}]. A listing whose product
-- other stores also sell keeps the product's unit; one with a clashing size is left as it is.
create or replace function public.set_listing_sizes(p_token text, p_rows jsonb)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare r jsonb; n int := 0; v_pid bigint;
begin
  if not exists (select 1 from ingest_secrets where name = 'collector'
                 and token_hash = encode(digest(p_token, 'sha256'), 'hex')) then raise exception 'bad token'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    select product_id into v_pid from listings where id = (r->>'id')::bigint;
    continue when v_pid is null or (r->>'unit') not in ('kg','L','pc') or (r->>'qty')::numeric <= 0 or (r->>'pack')::int < 1;
    continue when exists (select 1 from listings x where x.product_id = v_pid and x.id <> (r->>'id')::bigint);
    continue when exists (select 1 from listings x join listings l on l.id = (r->>'id')::bigint
                          where x.store_id = l.store_id and x.product_id = v_pid and x.id <> l.id
                            and x.qty = round((r->>'qty')::numeric, 3) and x.pack_count = (r->>'pack')::int);
    update listings set qty = round((r->>'qty')::numeric, 3), pack_count = (r->>'pack')::int where id = (r->>'id')::bigint;
    update products set unit = r->>'unit' where id = v_pid and unit <> r->>'unit';
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.set_listing_sizes from public;
grant execute on function public.set_listing_sizes to anon;

-- Old prices claimed with 60%+ off that we never saw charged (same rule as ingest_items above).
create or replace function public.clear_unproven_discounts(p_token text)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare n int;
begin
  if not exists (select 1 from ingest_secrets where name = 'collector'
                 and token_hash = encode(digest(p_token, 'sha256'), 'hex')) then raise exception 'bad token'; end if;
  update price_observations o set was_price = null
   where o.was_price is not null and o.price < o.was_price * 0.4
     and not exists (select 1 from price_observations p where p.listing_id = o.listing_id and p.id <> o.id and p.price >= o.was_price * 0.9);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.clear_unproven_discounts from public;
grant execute on function public.clear_unproven_discounts to anon;
