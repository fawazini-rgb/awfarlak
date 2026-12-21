-- Google Product Taxonomy (Fawaz 2026-12-21: use Google's index and barcodes together).
-- Our departments/groups stay the menu; each product also gets its deepest Google category,
-- so a group can open into finer levels (e.g. diapers > pants > size 4).
create table if not exists public.gpt_categories (
  id int primary key,
  parent_id int,
  depth int not null,
  name_ar text not null,
  name_en text not null,
  path int[] not null
);
alter table public.gpt_categories enable row level security;
drop policy if exists gpt_read on public.gpt_categories;
create policy gpt_read on public.gpt_categories for select using (true);
grant select on public.gpt_categories to anon, authenticated;
alter table public.products add column if not exists gpt_id int;
alter table public.products add column if not exists gpt_path int[];
create index if not exists products_gpt_path_gin on public.products using gin (gpt_path);
create index if not exists products_gpt_todo on public.products (id) where gpt_id is null;
create or replace function public.load_gpt(p_token text, p_rows jsonb)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare n int;
begin
  if not exists (select 1 from ingest_secrets where name = 'collector'
                 and token_hash = encode(digest(p_token, 'sha256'), 'hex')) then
    raise exception 'bad token';
  end if;
  insert into gpt_categories (id, parent_id, depth, name_ar, name_en, path)
  select (r->>'id')::int, nullif(r->>'parent_id','')::int, (r->>'depth')::int, r->>'name_ar', r->>'name_en',
         array(select jsonb_array_elements_text(r->'path')::int)
    from jsonb_array_elements(p_rows) r
  on conflict (id) do update set parent_id = excluded.parent_id, depth = excluded.depth,
    name_ar = excluded.name_ar, name_en = excluded.name_en, path = excluded.path;
  get diagnostics n = row_count;
  return n;
end $$;
create or replace function public.set_product_gpt(p_token text, p_rows jsonb)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare n int;
begin
  if not exists (select 1 from ingest_secrets where name = 'collector'
                 and token_hash = encode(digest(p_token, 'sha256'), 'hex')) then
    raise exception 'bad token';
  end if;
  update products p set gpt_id = c.id, gpt_path = c.path
    from jsonb_array_elements(p_rows) r
    join gpt_categories c on c.id = (r->>'gpt')::int
   where p.id = (r->>'id')::bigint;
  get diagnostics n = row_count;
  -- -1: looked at, no category fits (not asked again).
  update products p set gpt_id = -1, gpt_path = '{}'
    from jsonb_array_elements(p_rows) r
   where (r->>'gpt')::int = -1 and p.id = (r->>'id')::bigint;
  return n;
end $$;
revoke all on function public.load_gpt(text, jsonb) from public;
revoke all on function public.set_product_gpt(text, jsonb) from public;
grant execute on function public.load_gpt(text, jsonb) to anon;
grant execute on function public.set_product_gpt(text, jsonb) to anon;
notify pgrst, 'reload schema';
