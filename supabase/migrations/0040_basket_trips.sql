-- «اشتريته قبل» kept in the account for good (Fawaz 2026-12-23: "وتحفظها للأبد").
-- Each row is one basket the user marked as bought, with its items and the prices at that moment.
create table if not exists public.basket_trips (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  bought_at timestamptz not null,
  items jsonb not null,
  primary key (user_id, bought_at)
);
alter table public.basket_trips enable row level security;
drop policy if exists "own trips" on public.basket_trips;
create policy "own trips" on public.basket_trips for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.basket_trips to authenticated;
