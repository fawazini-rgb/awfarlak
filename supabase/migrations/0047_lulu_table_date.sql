-- Lulu prices from Fawaz's table were captured on 2026-12-23 (table saved 20:42 Kuwait), but were loaded on
-- 2026-12-24 at ~03:35 Kuwait, so they showed the load time. Rule 5: show when the price was really taken.
update public.price_observations o
   set observed_at = '2026-12-23 17:42:00+00'
  from public.listings l
 where l.id = o.listing_id
   and l.store_id = 'lulu'
   and l.url like 'https://gcc.luluhypermarket.com/%'
   and o.observed_at between '2026-12-24 00:30:00+00' and '2026-12-24 01:00:00+00';
select count(*) as fixed from public.price_observations o join public.listings l on l.id = o.listing_id
 where l.store_id = 'lulu' and o.observed_at = '2026-12-23 17:42:00+00';
