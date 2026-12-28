-- Limits how many emails the store's forms and checkout can send, so spam cannot use up the daily allowance.
-- 'save' is how many orders can be saved to the database, which goes on after the order emails run out.
-- Used by functions/store-mail/index.ts. Run after welcome-email.sql. Safe to run again.
create schema if not exists private;
create table if not exists private.mail_log (
  id      bigint generated always as identity primary key,
  kind    text not null,
  sender  text not null,   -- a scrambled network address, removed after two days
  sent_at timestamptz not null default now()
);
alter table private.mail_log enable row level security;

create or replace function public.allow_store_mail(p_kind text, p_sender text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare per_hour int := case when p_kind in ('order', 'save') then 10 else 5 end;
        per_day  int := case p_kind when 'save' then 500 when 'order' then 40 else 30 end;
begin
  perform pg_advisory_xact_lock(hashtext('store-mail'));
  delete from private.mail_log where sent_at < now() - interval '2 days';
  if (select count(*) from private.mail_log l where l.kind = p_kind and l.sender = p_sender and l.sent_at > now() - interval '1 hour') >= per_hour
  or (select count(*) from private.mail_log l where l.kind = p_kind and l.sent_at > now() - interval '1 day') >= per_day then return false; end if;
  insert into private.mail_log (kind, sender) values (p_kind, p_sender);
  return true;
end $$;
revoke all on function public.allow_store_mail(text, text) from public, anon, authenticated;
grant execute on function public.allow_store_mail(text, text) to service_role;
