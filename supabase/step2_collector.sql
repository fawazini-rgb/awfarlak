-- Step 2 (paste once in SQL Editor): price collector + Ramez store.
-- Automated price collection from store sites that allow it (robots.txt checked per run).
-- The collector authenticates with an ingest token; only its SHA-256 hash is stored here,
-- so this token can add prices and nothing else (it is not the service_role key).
create extension if not exists pgcrypto;

alter table public.products add column if not exists match_key text;
alter table public.products add column if not exists image_url text;
create unique index if not exists products_match_key on public.products (match_key) where match_key is not null;

create table if not exists public.ingest_secrets (
  name        text primary key,
  token_hash  text not null
);
alter table public.ingest_secrets enable row level security; -- no policies: unreadable via the API
insert into public.ingest_secrets (name, token_hash)
values ('collector', 'a53d5da3dbfaf3eee2411dca565f3faff0b69f03a82daab3f520ec5e908a83e6')
on conflict (name) do update set token_hash = excluded.token_hash;

create table if not exists public.ingest_runs (
  id          bigint generated always as identity primary key,
  store_id    text not null,
  items       int not null,
  inserted    int not null,
  refreshed   int not null,
  skipped     int not null,
  ran_at      timestamptz not null default now()
);
alter table public.ingest_runs enable row level security;

-- p_items: [{name, url, price, old_price, qty, pack_count, unit, category, image, in_stock, external_id}]
create or replace function public.ingest_items(p_token text, p_store text, p_items jsonb)
returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  it jsonb;
  v_key text;
  v_product bigint;
  v_listing bigint;
  v_price numeric;
  v_old numeric;
  v_last record;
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
    -- Skip broken listings: no price, absurd price, or a "discount" over 80% (usually a per-piece price on a carton).
    if v_price is null or v_price <= 0 or v_price > 5000 or (v_old is not null and v_price < v_old * 0.2) then
      n_skip := n_skip + 1; continue;
    end if;
    if (it->>'unit') not in ('kg','L','pc') then n_skip := n_skip + 1; continue; end if;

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
    on conflict (store_id, product_id, qty, pack_count) do update set url = excluded.url
    returning id into v_listing;

    select id, price, was_price, in_stock into v_last from price_observations
     where listing_id = v_listing and status = 'live' and not shareholder_only
     order by observed_at desc limit 1;

    if v_last.id is not null and v_last.price = v_price and v_last.was_price is not distinct from v_old
       and v_last.in_stock = coalesce((it->>'in_stock')::boolean, true) then
      update price_observations set observed_at = now() where id = v_last.id;  -- same price: just mark it fresh
      n_ref := n_ref + 1;
    else
      insert into price_observations (listing_id, price, was_price, in_stock, source)
      values (v_listing, v_price, v_old, coalesce((it->>'in_stock')::boolean, true), 'web');
      n_ins := n_ins + 1;
    end if;
  end loop;

  insert into ingest_runs (store_id, items, inserted, refreshed, skipped)
  values (p_store, jsonb_array_length(p_items), n_ins, n_ref, n_skip);
  return jsonb_build_object('inserted', n_ins, 'refreshed', n_ref, 'skipped', n_skip);
end $$;

revoke all on function public.ingest_items from public;
grant execute on function public.ingest_items to anon, authenticated;

insert into public.stores (id, name_ar, name_en, kind, area, website, is_coop)
values ('ramez', 'أسواق رامز', 'Ramez', 'hyper', 'الكويت كلها', 'https://ramezshopping.com', false)
on conflict (id) do nothing;
