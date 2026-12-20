-- Join the same product across stores by its barcode (Fawaz 2026-12-20: more real comparisons).
-- City Hyper and Drops publish barcodes on their product pages.

create or replace function public.gtin_ok(raw text) returns text language plpgsql immutable as $$
declare d text := regexp_replace(coalesce(raw, ''), '\D', '', 'g'); s int := 0; i int;
begin
  if length(d) = 12 then d := '0' || d; end if;
  if length(d) = 14 and left(d, 1) = '0' then d := substr(d, 2); end if;
  if length(d) not in (8, 13) or d ~ '^0+$' then return null; end if;
  for i in 1 .. length(d) - 1 loop
    s := s + substr(d, length(d) - i, 1)::int * (case when i % 2 = 1 then 3 else 1 end);
  end loop;
  if (10 - s % 10) % 10 <> right(d, 1)::int then return null; end if;
  return d;
end $$;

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

-- Drops uses the barcode as its product id: give those products their barcode now.
update public.products p set gtin = g.gtin
from (
  select distinct on (public.gtin_ok(l.external_id)) l.product_id, public.gtin_ok(l.external_id) as gtin
  from public.listings l
  where l.store_id = 'drops' and l.external_id ~ '^\d{8,14}$' and public.gtin_ok(l.external_id) is not null
  order by public.gtin_ok(l.external_id), l.product_id
) g
where p.id = g.product_id and p.gtin is null
  and not exists (select 1 from public.products x where x.gtin = g.gtin);
