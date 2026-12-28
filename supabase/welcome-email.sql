-- Sends one welcome email when a customer's address is confirmed. Run after schema.sql. Safe to run again.
-- The email itself is in functions/welcome-email/index.ts.
create extension if not exists pg_net with schema extensions;
create schema if not exists private;

create table if not exists private.welcome_emails (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  token      uuid not null unique default gen_random_uuid(),   -- only the database and the sender know it
  sent_at    timestamptz,
  created_at timestamptz not null default now()
);
alter table private.welcome_emails enable row level security;

create or replace function private.queue_welcome_email() returns trigger
language plpgsql security definer set search_path = '' as $$
declare t uuid;
begin
  if new.email is null or new.email_confirmed_at is null then return new; end if;
  insert into private.welcome_emails (user_id) values (new.id) on conflict do nothing returning token into t;
  if t is not null then
    perform net.http_post(
      url := 'https://ojxteykteckyzrkfeove.supabase.co/functions/v1/welcome-email',
      body := jsonb_build_object('token', t),
      headers := '{"Content-Type": "application/json"}'::jsonb,
      timeout_milliseconds := 10000);
  end if;
  return new;
exception when others then   -- a problem with the email must never stop someone from signing up
  raise warning 'welcome email not queued: %', sqlerrm;
  return new;
end $$;

drop trigger if exists send_welcome_email on auth.users;
create trigger send_welcome_email after insert or update of email_confirmed_at on auth.users
  for each row execute function private.queue_welcome_email();

-- Used only by the sender: claims the email so it goes out once, and gives it back if sending fails.
create or replace function public.claim_welcome_email(p_token uuid) returns table (email text, name text)
language sql security definer set search_path = '' as $$
  with c as (update private.welcome_emails set sent_at = now() where token = p_token and sent_at is null returning user_id)
  select u.email::text, coalesce(u.raw_user_meta_data ->> 'full_name', '') from auth.users u join c on c.user_id = u.id;
$$;
create or replace function public.release_welcome_email(p_token uuid) returns void
language sql security definer set search_path = '' as $$
  update private.welcome_emails set sent_at = null where token = p_token;
$$;
revoke all on function public.claim_welcome_email(uuid), public.release_welcome_email(uuid) from public, anon, authenticated;
grant execute on function public.claim_welcome_email(uuid), public.release_welcome_email(uuid) to service_role;
