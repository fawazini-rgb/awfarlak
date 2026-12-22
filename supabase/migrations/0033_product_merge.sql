-- 0033: the AI matcher joins the same product sold by different stores (Fawaz approved 2026-12-22).
-- product_aliases remembers the barcode and name key of every merged-away product, so the next price run
-- adds its prices to the kept product instead of making the duplicate again.

create table if not exists public.product_aliases (
  key         text primary key,
  product_id  bigint not null references public.products(id) on delete cascade,
  created_at  timestamptz not null default now()
);
create index if not exists product_aliases_product on public.product_aliases(product_id);
alter table public.product_aliases enable row level security;

create table if not exists public.product_merges (
  id         bigint generated always as identity primary key,
  kept       bigint not null,
  dropped    bigint not null,
  dropped_name text,
  merged_at  timestamptz not null default now()
);
alter table public.product_merges enable row level security;

create or replace function public.merge_products(p_token text, p_pairs jsonb)
returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  pr jsonb; v_keep bigint; v_drop bigint; d record;
  n_merged int := 0; n_skip int := 0;
begin
  if not exists (select 1 from ingest_secrets where name = 'collector'
                 and token_hash = encode(digest(p_token, 'sha256'), 'hex')) then
    raise exception 'bad token';
  end if;
  for pr in select * from jsonb_array_elements(p_pairs) loop
    v_keep := (pr->>0)::bigint;
    v_drop := (pr->>1)::bigint;
    -- Only join products that no store sells both of, so no price is lost or mixed.
    if v_keep = v_drop
       or not exists (select 1 from products where id = v_keep)
       or not exists (select 1 from products where id = v_drop)
       or exists (select 1 from listings a join listings b on a.store_id = b.store_id
                   where a.product_id = v_keep and b.product_id = v_drop) then
      n_skip := n_skip + 1;
      continue;
    end if;
    select id, match_key, gtin, name_ar, image_url into d from products where id = v_drop;
    update listings set product_id = v_keep where product_id = v_drop;
    update product_ratings set product_id = v_keep where product_id = v_drop
      and not exists (select 1 from product_ratings r where r.product_id = v_keep and r.user_id = product_ratings.user_id);
    update price_alerts set product_id = v_keep where product_id = v_drop
      and not exists (select 1 from price_alerts r where r.product_id = v_keep and r.user_id = price_alerts.user_id);
    update product_aliases set product_id = v_keep where product_id = v_drop;
    insert into product_aliases (key, product_id) values ('key:' || d.match_key, v_keep)
      on conflict (key) do update set product_id = excluded.product_id;
    if d.gtin is not null then
      insert into product_aliases (key, product_id) values ('gtin:' || d.gtin, v_keep)
        on conflict (key) do update set product_id = excluded.product_id;
    end if;
    insert into product_merges (kept, dropped, dropped_name) values (v_keep, v_drop, d.name_ar);
    delete from products where id = v_drop;
    update products set image_url = coalesce(image_url, d.image_url), gtin = coalesce(gtin, d.gtin) where id = v_keep;
    n_merged := n_merged + 1;
  end loop;
  return jsonb_build_object('merged', n_merged, 'skipped', n_skip);
end $$;
revoke all on function public.merge_products from public;
grant execute on function public.merge_products to anon, authenticated;

create or replace function public.ingest_items(p_token text, p_store text, p_items jsonb)
returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  it jsonb; v_key text; v_gtin text; v_by_key bigint; v_product bigint; v_listing bigint; v_price numeric; v_old numeric; v_until date; v_last record;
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
    v_product := null;
    -- Same barcode = same product, whatever each store calls it.
    if v_gtin is not null then select id into v_product from products where gtin = v_gtin; end if;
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
