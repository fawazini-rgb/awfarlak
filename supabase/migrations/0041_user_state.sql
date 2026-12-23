-- Everything a signed-in user keeps (Fawaz 2026-12-23: "وينحفظ كل شي"): preferences, favourites and the current basket,
-- as one JSON document per account. Past purchases are in basket_trips (0040).
create table if not exists public.user_state (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.user_state enable row level security;
drop policy if exists "own state" on public.user_state;
create policy "own state" on public.user_state for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.user_state to authenticated;
