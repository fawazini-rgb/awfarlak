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
