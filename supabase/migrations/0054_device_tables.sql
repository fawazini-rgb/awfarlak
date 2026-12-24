-- Device stores loaded from Fawaz's agents' files (he chose «لولو ومحلات الأجهزة», 2026-12-25), non-consumer side.
insert into public.stores (id, name_ar, name_en, kind, area, website, is_coop) values
  ('eureka', 'يوريكا', 'Eureka', 'electronics', 'الكويت كلها', 'https://www.eureka.com.kw', false),
  ('jarir', 'مكتبة جرير', 'Jarir Bookstore', 'electronics', 'الكويت كلها', 'https://www.jarir.com', false)
on conflict (id) do nothing;

-- Prices from a file are stamped with the time they were read, not the time they were loaded (rule 5).
create or replace function public.set_load_time(p_token text, p_store text, p_since timestamptz, p_taken timestamptz)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare n int;
begin
  if not exists (select 1 from ingest_secrets where name = 'collector'
                 and token_hash = encode(digest(p_token, 'sha256'), 'hex')) then
    raise exception 'bad token';
  end if;
  if p_taken >= p_since or p_taken < p_since - interval '30 days' then raise exception 'bad time'; end if;
  update price_observations o set observed_at = p_taken
    from listings l
   where l.id = o.listing_id and l.store_id = p_store and o.observed_at between p_since and p_since + interval '2 hours';
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.set_load_time(text, text, timestamptz, timestamptz) from public;
grant execute on function public.set_load_time(text, text, timestamptz, timestamptz) to anon;
notify pgrst, 'reload schema';
