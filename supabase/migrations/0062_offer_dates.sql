-- 0062: offer dates from Instagram (and any future TikTok) posts (Fawaz 2026-12-26, standing rule): next to the store
-- the site shows when the offer starts, when it ends and how many days are left. The end date was already kept
-- (price_observations.valid_until); this adds the start date stated in the post and the day it was posted.
alter table public.listings add column if not exists valid_from date;
alter table public.listings add column if not exists posted_on date;

-- Called by the collector right after ingest_items, for the same store's items: [{external_id, valid_from, posted_on}].
create or replace function public.set_offer_dates(p_token text, p_store text, p_rows jsonb)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare n int;
begin
  if not exists (select 1 from ingest_secrets where name = 'collector'
                 and token_hash = encode(digest(p_token, 'sha256'), 'hex')) then raise exception 'bad token'; end if;
  update listings l set valid_from = nullif(r->>'valid_from', '')::date, posted_on = nullif(r->>'posted_on', '')::date
    from jsonb_array_elements(p_rows) r
   where l.store_id = p_store and l.external_id = r->>'external_id';
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.set_offer_dates(text, text, jsonb) from public;
grant execute on function public.set_offer_dates(text, text, jsonb) to anon, authenticated;

-- Offers already on the site: the post day is not known for them, but posts are read within a day of being posted
-- and their first price is kept, so the first time we saw the offer is the closest honest "posted" day.
update listings l set posted_on = (select min(o.observed_at)::date from price_observations o where o.listing_id = l.id)
 where l.url like 'https://www.instagram.com/%' and l.posted_on is null;
