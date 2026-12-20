-- 0009: a "flyers" folder in Supabase Storage with one sub-folder per store.
-- Fawaz uploads flyer photos or PDFs there; the collector reads them with Claude every 6 hours.
insert into storage.buckets (id, name, public) values ('flyers', 'flyers', true) on conflict (id) do nothing;
drop policy if exists "flyers are listable" on storage.objects;
create policy "flyers are listable" on storage.objects for select to anon using (bucket_id = 'flyers');
-- Sub-folders: lulu = لولو هايبر, nader = سوق النادر, sheeel = شيل, ramez = أسواق رامز
do $$
begin
  insert into storage.objects (bucket_id, name, metadata)
  select 'flyers', f || '/.emptyFolderPlaceholder', '{"size":0,"mimetype":"text/plain"}'::jsonb
  from unnest(array['lulu','nader','sheeel','ramez']) as f
  where not exists (select 1 from storage.objects o where o.bucket_id = 'flyers' and o.name = f || '/.emptyFolderPlaceholder');
exception when others then
  raise notice 'Make the folders by hand in Storage: %', sqlerrm;
end $$;
