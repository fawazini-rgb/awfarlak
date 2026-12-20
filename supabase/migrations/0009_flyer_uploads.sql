-- 0009: a "flyers" folder in Supabase Storage. Fawaz uploads flyer photos or PDFs there;
-- the collector reads them with Claude every 6 hours. Public read so the collector can list it.
insert into storage.buckets (id, name, public) values ('flyers', 'flyers', true) on conflict (id) do nothing;
drop policy if exists "flyers are listable" on storage.objects;
create policy "flyers are listable" on storage.objects for select to anon using (bucket_id = 'flyers');
-- More Jahra-area co-ops.
insert into public.stores (id, name_ar, name_en, kind, area, website, is_coop) values ('coop-qasr','جمعية القصر','Qasr Co-op','coop','الجهراء',null,true), ('coop-naeem','جمعية النعيم','Naeem Co-op','coop','الجهراء',null,true), ('coop-waha','جمعية الواحة','Waha Co-op','coop','الجهراء',null,true), ('coop-saad','جمعية سعد العبدالله','Saad Al-Abdullah Co-op','coop','الجهراء',null,true) on conflict (id) do nothing;
