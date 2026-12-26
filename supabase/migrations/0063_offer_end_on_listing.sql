-- 0063: the offer end day was kept in price_observations.valid_until, but the latest_prices view was made before
-- that column existed, so the site never saw it. Keep it on the listing too (with valid_from/posted_on from 0062),
-- so the product page can show the end date and days left (Fawaz's rule 16, 2026-12-26).
alter table public.listings add column if not exists valid_until date;

create or replace function public.set_offer_dates(p_token text, p_store text, p_rows jsonb)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare n int;
begin
  if not exists (select 1 from ingest_secrets where name = 'collector'
                 and token_hash = encode(digest(p_token, 'sha256'), 'hex')) then raise exception 'bad token'; end if;
  update listings l set valid_from = nullif(r->>'valid_from', '')::date, posted_on = nullif(r->>'posted_on', '')::date,
                        valid_until = nullif(r->>'valid_until', '')::date
    from jsonb_array_elements(p_rows) r
   where l.store_id = p_store and l.external_id = r->>'external_id';
  get diagnostics n = row_count;
  return n;
end $$;

-- Offers already on the site: the end day of their latest price.
update listings l set valid_until = o.valid_until
  from (select distinct on (listing_id) listing_id, valid_until from price_observations
         where status = 'live' and not shareholder_only order by listing_id, observed_at desc) o
 where o.listing_id = l.id and o.valid_until is not null and l.valid_until is null;
