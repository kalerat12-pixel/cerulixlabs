-- Customer accounts for the CerulixLabs store.
-- Run this once in your Supabase project: SQL Editor > New query > paste > Run. It is safe to run again.
-- Row level security lets each signed-in customer reach only their own rows.

create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  name       text not null default '' check (length(name) <= 200),
  phone      text not null default '' check (length(phone) <= 200),
  address1   text not null default '' check (length(address1) <= 200),
  address2   text not null default '' check (length(address2) <= 200),
  city       text not null default '' check (length(city) <= 200),
  state      text not null default '' check (length(state) <= 2),
  zip        text not null default '' check (length(zip) <= 10),
  updated_at timestamptz not null default now()
);

-- What the customer submitted, for their own order history. It comes from their browser, so it is not proof
-- of the price or of payment: check those with your payment provider.
create table if not exists public.orders (
  user_id   uuid not null references auth.users (id) on delete cascade,
  id        text not null check (length(id) <= 40),
  placed_at timestamptz not null default now(),
  items     jsonb not null check (jsonb_typeof(items) = 'array' and length(items::text) <= 20000),
  ship_to   jsonb not null check (jsonb_typeof(ship_to) = 'object' and length(ship_to::text) <= 4000),
  total     numeric(10, 2) not null check (total >= 0),
  status    text not null default 'submitted',   -- change it here to paid, shipped and so on; customers see it
  primary key (user_id, id)
);

alter table public.profiles enable row level security;
alter table public.orders   enable row level security;

revoke all on public.profiles, public.orders from anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select on public.orders to authenticated;
grant insert (user_id, id, items, ship_to, total, status) on public.orders to authenticated;

drop policy if exists "Read own profile"   on public.profiles;
drop policy if exists "Create own profile" on public.profiles;
drop policy if exists "Change own profile" on public.profiles;
drop policy if exists "Read own orders"    on public.orders;
drop policy if exists "Add own orders"     on public.orders;

create policy "Read own profile"   on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "Create own profile" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "Change own profile" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "Read own orders"    on public.orders   for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own orders"     on public.orders   for insert to authenticated
  with check ((select auth.uid()) = user_id and status in ('submitted', 'test'));
