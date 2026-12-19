-- One-paste setup for a fresh project: all migrations + seed
-- Awfrlkom (أوفر لكم): initial schema
-- Prices are in KWD with 3 decimals. Unit price is computed in the app from
-- price, qty, pack_count, deal and the user's delivery preference.

create extension if not exists pg_trgm;

-- ───────────── Catalog ─────────────
create table public.stores (
  id            text primary key,                 -- e.g. 'lulu', 'coop-jahra'
  name_ar       text not null,
  name_en       text,
  kind          text not null check (kind in ('coop','supermarket','hyper','delivery','online','market','home','electronics','general')),
  area          text not null default 'الكويت كلها',
  delivery_fee  numeric(10,3) not null default 0,
  min_order     numeric(10,3),
  website       text,                             -- buy link base (shown only, never scraped unless allowed)
  is_coop       boolean not null default false,
  read_allowed  boolean not null default false,   -- automated reads allowed after terms review
  partner       boolean not null default false,   -- store sends its own prices ("سعر رسمي من المتجر")
  created_at    timestamptz not null default now()
);

create table public.products (
  id               bigint generated always as identity primary key,
  gtin             text unique,                   -- barcode
  model_no         text,                          -- electronics / furniture
  name_ar          text not null,
  name_en          text,
  brand            text,
  category         text not null,
  unit             text not null check (unit in ('kg','L','pc')),
  freshness_class  text not null default 'grocery' check (freshness_class in ('grocery','durable')),
  search_text      text generated always as (lower(coalesce(name_ar,'') || ' ' || coalesce(name_en,'') || ' ' || coalesce(brand,'') || ' ' || coalesce(gtin,'') || ' ' || coalesce(model_no,''))) stored,
  created_at       timestamptz not null default now()
);
create index products_search_trgm on public.products using gin (search_text gin_trgm_ops);

-- One store's way of selling a product (size + pack).
create table public.listings (
  id           bigint generated always as identity primary key,
  store_id     text not null references public.stores(id) on delete cascade,
  product_id   bigint not null references public.products(id) on delete cascade,
  external_id  text,
  url          text,
  qty          numeric(10,3) not null check (qty > 0),   -- per item, in product.unit
  pack_count   int not null default 1 check (pack_count > 0),
  unique (store_id, product_id, qty, pack_count)
);

-- ───────────── Prices ─────────────
create table public.price_observations (
  id                bigint generated always as identity primary key,
  listing_id        bigint not null references public.listings(id) on delete cascade,
  price             numeric(10,3) not null check (price > 0),
  was_price         numeric(10,3),
  deal              text check (deal in ('b1g1')),
  shareholder_only  boolean not null default false,
  in_stock          boolean not null default true,
  source            text not null check (source in ('user','web','api','store')),
  user_id           uuid references auth.users(id) on delete set null,
  photo_path        text,                          -- private bucket, review only
  status            text not null default 'live' check (status in ('live','held','rejected')),
  observed_at       timestamptz not null default now()
);
create index price_obs_listing_time on public.price_observations (listing_id, observed_at desc);
create index price_obs_held on public.price_observations (listing_id) where status = 'held';

-- Hold outliers until a second user confirms; award a point for live user prices.
create or replace function public.price_observation_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  med numeric;
  twin bigint;
begin
  if new.source <> 'user' then return new; end if;
  new.user_id := auth.uid();
  new.observed_at := now();
  select percentile_cont(0.5) within group (order by price) into med
    from price_observations
   where listing_id = new.listing_id and status = 'live'
     and observed_at > now() - interval '30 days';
  if med is not null and (new.price < med * 0.5 or new.price > med * 2) then
    -- confirmed by another user's similar held price in the last 3 days?
    select id into twin from price_observations
     where listing_id = new.listing_id and status = 'held'
       and user_id is distinct from new.user_id
       and abs(price - new.price) <= new.price * 0.05
       and observed_at > now() - interval '3 days'
     limit 1;
    if twin is null then
      new.status := 'held';
    else
      update price_observations set status = 'live' where id = twin;
      new.status := 'live';
    end if;
  else
    new.status := 'live';
  end if;
  if new.status = 'live' and new.user_id is not null then
    update profiles set points = points + 1 where id = new.user_id;
  end if;
  return new;
end $$;

create trigger price_observation_guard before insert on public.price_observations
  for each row execute function public.price_observation_guard();

-- Latest live price per listing (regular and shareholder separately).
create or replace view public.latest_prices with (security_invoker = true) as
select distinct on (o.listing_id, o.shareholder_only)
       o.*, (o.photo_path is not null) as verified
  from public.price_observations o
 where o.status = 'live'
 order by o.listing_id, o.shareholder_only, o.observed_at desc;

-- 30-day average price per listing, for the fake-deal flag.
create or replace view public.listing_avg30 with (security_invoker = true) as
select listing_id, avg(price)::numeric(10,3) as avg_price, count(*) as n
  from public.price_observations
 where status = 'live' and not shareholder_only and observed_at > now() - interval '30 days'
 group by listing_id;

-- ───────────── Users ─────────────
create table public.profiles (
  id                uuid primary key references auth.users(id) on delete cascade,
  display_name      text,
  area              text not null default 'الجهراء',
  coop_ids          text[] not null default '{}',
  include_delivery  boolean not null default true,
  show_stale        boolean not null default false,
  points            int not null default 0,
  created_at        timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Apple requires in-app account deletion. Prices stay, without the name (user_id → null).
create or replace function public.delete_my_account() returns void
language sql security definer set search_path = public, auth as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

create table public.product_ratings (
  user_id     uuid not null references auth.users(id) on delete cascade,
  product_id  bigint not null references public.products(id) on delete cascade,
  stars       int not null check (stars between 1 and 5),
  created_at  timestamptz not null default now(),
  primary key (user_id, product_id)
);
create table public.store_ratings (
  user_id     uuid not null references auth.users(id) on delete cascade,
  store_id    text not null references public.stores(id) on delete cascade,
  stars       int not null check (stars between 1 and 5),   -- delivery, service, returns
  created_at  timestamptz not null default now(),
  primary key (user_id, store_id)
);
create or replace view public.product_rating_summary with (security_invoker = true) as
select product_id, round(avg(stars)::numeric, 1) as avg_stars, count(*) as n
  from public.product_ratings group by product_id;
create or replace view public.store_rating_summary with (security_invoker = true) as
select store_id, round(avg(stars)::numeric, 1) as avg_stars, count(*) as n
  from public.store_ratings group by store_id;

create table public.price_alerts (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  product_id  bigint not null references public.products(id) on delete cascade,
  target      numeric(10,3) not null check (target > 0),
  active      boolean not null default true,
  unique (user_id, product_id)
);

-- Kuwaiti dialect → canonical word (كلينكس → مناديل). Users suggest, admin approves.
create table public.dialect_terms (
  term          text primary key,
  canonical     text not null,
  approved      boolean not null default false,
  suggested_by  uuid references auth.users(id) on delete set null
);

-- Buy-link clicks go through the app (ready for affiliate tags later).
create table public.outbound_clicks (
  id          bigint generated always as identity primary key,
  listing_id  bigint references public.listings(id) on delete set null,
  clicked_at  timestamptz not null default now()
);

-- ───────────── Row level security ─────────────
alter table public.stores              enable row level security;
alter table public.products            enable row level security;
alter table public.listings            enable row level security;
alter table public.price_observations  enable row level security;
alter table public.profiles            enable row level security;
alter table public.product_ratings     enable row level security;
alter table public.store_ratings       enable row level security;
alter table public.price_alerts        enable row level security;
alter table public.dialect_terms       enable row level security;
alter table public.outbound_clicks     enable row level security;

-- Browsing needs no login.
create policy "read stores"   on public.stores   for select using (true);
create policy "read products" on public.products for select using (true);
create policy "read listings" on public.listings for select using (true);
create policy "read live prices" on public.price_observations for select
  using (status = 'live' or user_id = auth.uid());
create policy "read ratings"  on public.product_ratings for select using (true);
create policy "read store ratings" on public.store_ratings for select using (true);
create policy "read approved dialect" on public.dialect_terms for select using (approved);

-- Signed-in users (Apple / Google) add prices, ratings, alerts.
create policy "add user price" on public.price_observations for insert to authenticated
  with check (source = 'user');
create policy "own profile read"   on public.profiles for select using (id = auth.uid());
create policy "own profile update" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy "own rating write"   on public.product_ratings for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own store rating"   on public.store_ratings  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own alerts"         on public.price_alerts   for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "suggest dialect"    on public.dialect_terms  for insert to authenticated with check (approved = false and suggested_by = auth.uid());
create policy "log click"          on public.outbound_clicks for insert with check (true);

-- Points can only change through the trigger.
revoke update (points) on public.profiles from authenticated, anon;

-- ───────────── Storage: receipt / shelf photos (private) ─────────────
insert into storage.buckets (id, name, public) values ('price-photos', 'price-photos', false)
  on conflict (id) do nothing;
create policy "upload own photo" on storage.objects for insert to authenticated
  with check (bucket_id = 'price-photos' and (storage.foldername(name))[1] = auth.uid()::text);
-- New Supabase projects don't grant table access to the API roles by default.
-- RLS policies in 0001 still decide which rows each role can see or change.
grant usage on schema public to anon, authenticated;

grant select on public.stores, public.products, public.listings, public.price_observations,
  public.product_ratings, public.store_ratings, public.dialect_terms,
  public.latest_prices, public.listing_avg30, public.product_rating_summary, public.store_rating_summary
  to anon, authenticated;

grant insert on public.price_observations, public.dialect_terms to authenticated;
grant select on public.profiles to authenticated;
-- Column-level: users can edit their settings, never their points.
grant update (display_name, area, coop_ids, include_delivery, show_stale) on public.profiles to authenticated;
grant select, insert, update, delete on public.product_ratings, public.store_ratings, public.price_alerts to authenticated;
grant insert on public.outbound_clicks to anon, authenticated;

grant usage, select on all sequences in schema public to anon, authenticated;
-- Signed-in users add a price in one call: finds or creates the product (by barcode or
-- model number) and the store listing, then inserts the observation. The guard trigger
-- from 0001 still sets user_id, holds outliers and awards points.
create or replace function public.add_user_price(
  p_code          text,            -- barcode (GTIN) or model number
  p_name_ar       text,
  p_name_en       text,
  p_category      text,
  p_unit          text,            -- 'kg' | 'L' | 'pc'
  p_store_id      text,
  p_qty           numeric,
  p_pack_count    int,
  p_price         numeric,
  p_shareholder   boolean default false,
  p_photo_path    text default null
) returns table (observation_id bigint, status text)
language plpgsql security definer set search_path = public as $$
declare
  v_product bigint;
  v_listing bigint;
  v_is_gtin boolean := p_code ~ '^[0-9]{8,14}$';
begin
  if auth.uid() is null then raise exception 'sign in required'; end if;
  if p_price is null or p_price <= 0 or p_price > 10000 then raise exception 'invalid price'; end if;
  if p_unit not in ('kg','L','pc') then raise exception 'invalid unit'; end if;
  if coalesce(trim(p_code), '') = '' then raise exception 'barcode or model required'; end if;

  select id into v_product from products
   where (v_is_gtin and gtin = p_code) or (not v_is_gtin and model_no = p_code)
   limit 1;
  if v_product is null then
    if coalesce(trim(p_name_ar), '') = '' then raise exception 'name required for a new product'; end if;
    insert into products (gtin, model_no, name_ar, name_en, category, unit, freshness_class)
    values (case when v_is_gtin then p_code end, case when not v_is_gtin then p_code end,
            trim(p_name_ar), nullif(trim(p_name_en), ''), p_category, p_unit,
            case when p_category in ('إلكترونيات','منزل وأدوات','أثاث') then 'durable' else 'grocery' end)
    returning id into v_product;
  end if;

  insert into listings (store_id, product_id, qty, pack_count)
  values (p_store_id, v_product, p_qty, greatest(p_pack_count, 1))
  on conflict (store_id, product_id, qty, pack_count) do update set qty = excluded.qty
  returning id into v_listing;

  return query
  insert into price_observations (listing_id, price, shareholder_only, source, photo_path)
  values (v_listing, p_price, coalesce(p_shareholder, false), 'user', p_photo_path)
  returning id, price_observations.status;
end $$;

revoke all on function public.add_user_price from public, anon;
grant execute on function public.add_user_price to authenticated;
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
-- Stores Fawaz chose (no prices: real prices come from users, official feeds and allowed reads).
insert into public.stores (id, name_ar, name_en, kind, area, website, is_coop) values
  ('sultan',     'مركز سلطان',   'The Sultan Center', 'supermarket', 'الكويت كلها', null, false),
  ('lulu',       'لولو',         'Lulu Hypermarket',  'hyper',       'الكويت كلها', 'https://gcc.luluhypermarket.com/en-kw', false),
  ('citycentre', 'سيتي سنتر',    'City Centre',       'hyper',       'الكويت كلها', null, false),
  ('talabat',    'طلبات مارت',   'talabat mart',      'delivery',    'الكويت كلها', 'https://www.talabat.com/kuwait', false),
  ('truevalue',  'ترو فاليو',    'True Value',        'home',        'الكويت كلها', null, false),
  ('abyat',      'أبيات',        'Abyat',             'home',        'الكويت كلها', null, false),
  ('ikea',       'إيكيا',        'IKEA',              'home',        'الكويت كلها', null, false),
  ('centrepoint','سنتربوينت',    'Centrepoint',       'general',     'الكويت كلها', null, false),
  ('noon',       'نون',          'noon',              'online',      'الكويت كلها', null, false),
  ('amazon',     'أمازون',       'Amazon',            'online',      'الكويت كلها', null, false),
  ('ananinja',   'أنا نينجا',    'Ana Ninja',         'delivery',    'الكويت كلها', 'https://ananinja.com/kw', false),
  ('nader',      'سوق النادر',   'Al-Nader',          'market',      'الجهراء',      'https://www.al-nader.com/ar/shop', false),
  ('aish',       'سوق العايش',   'Souq Al-Aish',      'market',      'الكويت كلها', null, false),
  ('maqadhe',    'مقاضي',        'Maqadhe',           'online',      'الكويت كلها', 'https://maqadhe.com', false),
  ('sheeel',     'شيل',          'Sheeel',            'online',      'الكويت كلها', 'https://www.sheeel.com', false),
  ('ramez',      'أسواق رامز',   'Ramez',             'hyper',       'الكويت كلها', 'https://ramezshopping.com', false),
  ('coop-jahra', 'جمعية الجهراء', 'Jahra Co-op',       'coop',        'الجهراء',      null, true),
  ('coop-oyoun', 'جمعية العيون',  'Al-Oyoun Co-op',    'coop',        'الجهراء',      null, true)
on conflict (id) do nothing;

insert into public.dialect_terms (term, canonical, approved) values
  ('دياي','دجاج',true),('كلينكس','مناديل',true),('جاي','شاي',true),('عيش','ارز',true),
  ('ماي','ماء',true),('كلاس','كوب',true),('pepsi','بيبسي',true)
on conflict (term) do nothing;
