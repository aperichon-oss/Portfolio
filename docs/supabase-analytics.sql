-- Portfolio analytics schema for Supabase.
-- Run the whole file in the Supabase SQL Editor (safe to re-run).
--
-- Security model:
--   * anon (public key shipped in the site) can only INSERT events.
--   * Nobody can SELECT the table with the public key.
--   * The /analytics dashboard reads through get_portfolio_analytics(),
--     which requires a dashboard password (only its SHA-256 hash is stored).

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.portfolio_analytics (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'pageview',
  path text not null,
  language text not null default 'unknown',
  referrer text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  viewport_width integer,
  viewport_height integer,
  created_at timestamptz not null default now()
);

alter table public.portfolio_analytics
add column if not exists metadata jsonb not null default '{}'::jsonb;

alter table public.portfolio_analytics enable row level security;

drop policy if exists "portfolio_analytics_insert_public" on public.portfolio_analytics;
create policy "portfolio_analytics_insert_public"
on public.portfolio_analytics
for insert
to anon
with check (
  type in ('pageview', 'chatbot_open', 'chatbot_message')
  and char_length(path) <= 200
  and char_length(language) <= 10
  and char_length(referrer) <= 300
  and pg_column_size(metadata) <= 2000
  and created_at between now() - interval '5 minutes' and now() + interval '5 minutes'
);

-- The old version of this file allowed anyone to read every event
-- (including chatbot questions). Remove that policy.
drop policy if exists "portfolio_analytics_select_public" on public.portfolio_analytics;

create index if not exists portfolio_analytics_created_at_idx
on public.portfolio_analytics (created_at desc);

create index if not exists portfolio_analytics_path_idx
on public.portfolio_analytics (path);

-- Dashboard password (hash only). RLS on, no policy: invisible to anon.
create table if not exists public.portfolio_analytics_config (
  id boolean primary key default true check (id),
  dashboard_password_sha256 text not null
);

alter table public.portfolio_analytics_config enable row level security;

create or replace function public.get_portfolio_analytics(p_password text, p_limit integer default 5000)
returns setof public.portfolio_analytics
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not exists (
    select 1
    from public.portfolio_analytics_config c
    where c.dashboard_password_sha256 = encode(extensions.digest(coalesce(p_password, ''), 'sha256'), 'hex')
  ) then
    raise exception 'invalid dashboard password' using errcode = '28000';
  end if;

  return query
    select *
    from (
      select *
      from public.portfolio_analytics
      order by created_at desc
      limit least(greatest(p_limit, 1), 20000)
    ) latest
    order by created_at asc;
end;
$$;

revoke all on function public.get_portfolio_analytics(text, integer) from public;
grant execute on function public.get_portfolio_analytics(text, integer) to anon, authenticated;

-- Automatic cleanup (keeps the free tier small).
-- Every Monday at 03:00 UTC: delete events older than 90 days, then keep at most
-- the 20 000 most recent rows. Change the numbers below if needed.
create extension if not exists pg_cron;

create or replace function public.purge_portfolio_analytics()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.portfolio_analytics
  where created_at < now() - interval '90 days';

  delete from public.portfolio_analytics
  where id in (
    select id from public.portfolio_analytics
    order by created_at desc
    offset 20000
  );
$$;

revoke all on function public.purge_portfolio_analytics() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'purge-portfolio-analytics';
select cron.schedule('purge-portfolio-analytics', '0 3 * * 1', 'select public.purge_portfolio_analytics()');

-- Then set (or change) the dashboard password by running, with your own value:
--
-- insert into public.portfolio_analytics_config (dashboard_password_sha256)
-- values (encode(extensions.digest('CHOOSE-A-LONG-PASSWORD', 'sha256'), 'hex'))
-- on conflict (id) do update set dashboard_password_sha256 = excluded.dashboard_password_sha256;
