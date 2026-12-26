-- 0061: price-drop alerts (fixed rule 6). A customer follows a product, with or without an account, and gets a
-- notification when its lowest price really falls. scripts/alerts/run.ts decides and sends, after each collection.
-- Light on purpose (Disk IO warning 2026-12-24): only followed products are read, each through an index.
-- Nothing here is readable through the API: every read and write goes through the functions below.

-- One row per follower and product. Signed in, the follower is the account (so a product followed on the Mac alerts
-- the phone too); otherwise it is the device's own random id.
create table if not exists public.price_watches (
  owner       text not null,                 -- 'u:<account>' or 'd:<device>'
  product_id  bigint not null references public.products(id) on delete cascade,
  user_id     uuid references auth.users(id) on delete cascade,
  snap        jsonb not null,                -- every store's price when last checked
  snap_at     timestamptz not null default now(),
  pending     jsonb,                         -- a very large drop, waiting for a second reading of the store
  last_drop   jsonb,                         -- {price, was, store, at}: shown on the favourites page
  created_at  timestamptz not null default now(),
  primary key (owner, product_id)
);
create index if not exists price_watches_product on public.price_watches (product_id);
alter table public.price_watches enable row level security;

create table if not exists public.push_devices (
  device      uuid primary key,
  owner       text not null,
  user_id     uuid references auth.users(id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  updated_at  timestamptz not null default now()
);
create index if not exists push_devices_owner on public.push_devices (owner);
alter table public.push_devices enable row level security;

-- The key pair that signs our notifications. The sender makes it on its first run.
create table if not exists public.push_keys (
  id           boolean primary key default true check (id),
  public_key   text not null,
  private_key  text not null
);
alter table public.push_keys enable row level security;
revoke all on public.price_watches, public.push_devices, public.push_keys from anon, authenticated;

-- Every store's latest price for one product, in the shape src/lib/alerts-rule.ts reads.
create or replace function public.watch_snap(p_product bigint) returns jsonb
language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'listingId', l.id, 'storeId', s.id, 'store', s.name_ar, 'qty', l.qty, 'packCount', l.pack_count,
           'price', o.price, 'wasPrice', o.was_price, 'deal', o.deal, 'inStock', o.in_stock,
           'observedAt', o.observed_at, 'avg30', a.avg_price) order by l.id), '[]'::jsonb)
    from listings l
    join stores s on s.id = l.store_id
    cross join lateral (select * from price_observations x
                         where x.listing_id = l.id and x.status = 'live' and not x.shareholder_only
                         order by x.observed_at desc limit 1) o
    cross join lateral (select case when count(*) >= 2 then avg(x.price)::numeric(10,3) end as avg_price
                          from price_observations x
                         where x.listing_id = l.id and x.status = 'live' and not x.shareholder_only
                           and x.observed_at > now() - interval '30 days') a
   where l.product_id = p_product;
$$;
revoke all on function public.watch_snap(bigint) from public, anon, authenticated;

create or replace function public.watch_owner(p_device uuid) returns text
language sql stable set search_path = public as $$
  select coalesce('u:' || auth.uid()::text, 'd:' || p_device::text);
$$;
revoke all on function public.watch_owner(uuid) from public, anon, authenticated;

-- Follow or unfollow. The prices of this moment are kept, so a drop is measured from what the customer saw.
create or replace function public.set_watch(p_device uuid, p_product bigint, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v_owner text := watch_owner(p_device);
begin
  if v_owner is null then raise exception 'no device'; end if;
  if not p_on then
    delete from price_watches where owner = v_owner and product_id = p_product;
    return;
  end if;
  if (select count(*) from price_watches where owner = v_owner) >= 200 then raise exception 'too many watches'; end if;
  if (select count(*) from price_watches) >= 50000 then raise exception 'full'; end if;
  insert into price_watches (owner, product_id, user_id, snap)
  values (v_owner, p_product, auth.uid(), watch_snap(p_product))
  on conflict do nothing;
end $$;

-- Opens the app: links this device to its follower, saves (or drops) its notification address, returns what is followed.
create or replace function public.sync_watches(p_device uuid, p_sub jsonb default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_owner text := watch_owner(p_device);
begin
  if p_device is null then raise exception 'no device'; end if;
  if auth.uid() is not null then -- signed in: what this device followed before joins the account
    insert into price_watches (owner, product_id, user_id, snap, snap_at, pending, last_drop, created_at)
    select v_owner, product_id, auth.uid(), snap, snap_at, pending, last_drop, created_at
      from price_watches where owner = 'd:' || p_device::text
    on conflict do nothing;
    delete from price_watches where owner = 'd:' || p_device::text;
  end if;
  if p_sub is null then
    delete from push_devices where device = p_device;
  else
    -- Only the browsers' own notification services: the sender never calls any other address.
    if p_sub->>'endpoint' !~ '^https://([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'
       or length(p_sub->>'endpoint') > 1000 or length(p_sub->'keys'->>'p256dh') > 200 or length(p_sub->'keys'->>'auth') > 100 then
      raise exception 'bad subscription';
    end if;
    if (select count(*) from push_devices) >= 5000 then raise exception 'full'; end if;
    delete from push_devices where endpoint = p_sub->>'endpoint' and device <> p_device;
    insert into push_devices (device, owner, user_id, endpoint, p256dh, auth)
    values (p_device, v_owner, auth.uid(), p_sub->>'endpoint', p_sub->'keys'->>'p256dh', p_sub->'keys'->>'auth')
    on conflict (device) do update set owner = excluded.owner, user_id = excluded.user_id, endpoint = excluded.endpoint,
      p256dh = excluded.p256dh, auth = excluded.auth, updated_at = now();
  end if;
  return jsonb_build_object(
    'key', (select public_key from push_keys),
    'watches', coalesce((select jsonb_agg(jsonb_build_object('id', product_id, 'drop', last_drop) order by created_at desc)
                           from price_watches where owner = v_owner), '[]'::jsonb));
end $$;

-- ── The sender (GitHub Actions, with the collectors' token) ──
create or replace function public.check_collector(p_token text) returns void
language plpgsql stable set search_path = public, extensions as $$
begin
  if not exists (select 1 from ingest_secrets where name = 'collector'
                 and token_hash = encode(digest(p_token, 'sha256'), 'hex')) then
    raise exception 'bad token';
  end if;
end $$;
revoke all on function public.check_collector(text) from public, anon, authenticated;

-- Saves the key pair once; always answers with the saved one.
create or replace function public.push_key_pair(p_token text, p_public text default null, p_private text default null) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform check_collector(p_token);
  if p_public is not null and p_private is not null then
    insert into push_keys (public_key, private_key) values (p_public, p_private) on conflict do nothing;
  end if;
  return (select jsonb_build_object('public', public_key, 'private', private_key) from push_keys);
end $$;

create or replace function public.watches_load(p_token text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform check_collector(p_token);
  return jsonb_build_object(
    'watches', coalesce((select jsonb_agg(jsonb_build_object('owner', owner, 'productId', product_id, 'snap', snap,
                 'snapAt', snap_at, 'pending', pending, 'lastDrop', last_drop)) from price_watches), '[]'::jsonb),
    'products', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name_ar, 'unit', p.unit,
                 'freshnessClass', p.freshness_class, 'gptPath', p.gpt_path, 'offers', watch_snap(p.id)))
                 from products p where p.id in (select product_id from price_watches)), '[]'::jsonb),
    'devices', coalesce((select jsonb_agg(jsonb_build_object('device', device, 'owner', owner, 'endpoint', endpoint,
                 'keys', jsonb_build_object('p256dh', p256dh, 'auth', auth))) from push_devices), '[]'::jsonb));
end $$;

-- p_updates: [{owner, productId, snap, snapAt, pending, lastDrop}]; p_dead: notification addresses that no longer exist.
create or replace function public.watches_save(p_token text, p_updates jsonb, p_dead jsonb default '[]') returns int
language plpgsql security definer set search_path = public, extensions as $$
declare n int;
begin
  perform check_collector(p_token);
  delete from push_devices where endpoint in (select jsonb_array_elements_text(p_dead));
  update price_watches w
     set snap = u->'snap', snap_at = (u->>'snapAt')::timestamptz,
         pending = nullif(u->'pending', 'null'::jsonb), last_drop = nullif(u->'lastDrop', 'null'::jsonb)
    from jsonb_array_elements(p_updates) u
   where w.owner = u->>'owner' and w.product_id = (u->>'productId')::bigint;
  get diagnostics n = row_count;
  return n;
end $$;

-- Two products joined into one (0033): the follower keeps following the one that stays.
create or replace function public.move_watches() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update price_watches w set product_id = new.kept
   where w.product_id = new.dropped and exists (select 1 from products where id = new.kept)
     and not exists (select 1 from price_watches k where k.owner = w.owner and k.product_id = new.kept);
  return new;
end $$;
drop trigger if exists move_watches on public.product_merges;
create trigger move_watches after insert on public.product_merges for each row execute function public.move_watches();

revoke all on function public.set_watch(uuid, bigint, boolean), public.sync_watches(uuid, jsonb),
  public.push_key_pair(text, text, text), public.watches_load(text), public.watches_save(text, jsonb, jsonb), public.move_watches() from public;
grant execute on function public.set_watch(uuid, bigint, boolean), public.sync_watches(uuid, jsonb),
  public.push_key_pair(text, text, text), public.watches_load(text), public.watches_save(text, jsonb, jsonb) to anon, authenticated;
notify pgrst, 'reload schema';
