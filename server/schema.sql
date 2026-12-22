-- Vairagya Reminders: shared database + notification schedule
-- Run once in Supabase SQL Editor. Safe to run again.

do $$ begin create extension if not exists pg_cron; exception when others then raise notice 'pg_cron not available: %', sqlerrm; end $$;
do $$ begin create extension if not exists pg_net;  exception when others then raise notice 'pg_net not available: %',  sqlerrm; end $$;

create table if not exists public.vr_reminders (
  id          text primary key,
  data        jsonb       not null default '{}'::jsonb,
  due_at      timestamptz,
  extra_min   int         not null default 0,
  snooze_at   timestamptz,
  snooze_sent boolean     not null default false,
  done        boolean     not null default false,
  deleted     boolean     not null default false,
  sent        int[]       not null default '{}',
  updated_ms  bigint      not null default 0,
  server_at   timestamptz not null default clock_timestamp()
);
create index if not exists vr_rem_due on public.vr_reminders (due_at) where not done and not deleted;
create index if not exists vr_rem_server_at on public.vr_reminders (server_at);

create table if not exists public.vr_push_subs (
  endpoint   text primary key,
  sub        jsonb not null,
  device     text,
  created_at timestamptz not null default now(),
  last_ok    timestamptz,
  last_err   text,
  fails      int not null default 0
);

create table if not exists public.vr_auth_fails (
  id bigserial primary key,
  at timestamptz not null default now()
);

create table if not exists public.vr_state (
  k text primary key,
  v jsonb,
  at timestamptz not null default now()
);

insert into public.vr_state (k, v) values ('cron_key', to_jsonb(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')))
  on conflict (k) do nothing;

-- Nobody except the server function (service role) may touch these tables.
alter table public.vr_reminders  enable row level security;
alter table public.vr_push_subs  enable row level security;
alter table public.vr_auth_fails enable row level security;
alter table public.vr_state      enable row level security;
revoke all on public.vr_reminders, public.vr_push_subs, public.vr_auth_fails, public.vr_state from anon, authenticated;

-- Two-way sync. Newest edit (updated_ms) wins. Returns everything changed since p_since.
create or replace function public.vr_sync(p_changes jsonb, p_since timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c jsonb;
  cur timestamptz;
  items jsonb;
begin
  for c in select * from jsonb_array_elements(coalesce(p_changes, '[]'::jsonb)) loop
    continue when coalesce(c->>'id', '') = '';
    insert into vr_reminders as r (id, data, due_at, extra_min, snooze_at, done, deleted, updated_ms, server_at, sent, snooze_sent)
    values (
      c->>'id',
      coalesce(c->'data', '{}'::jsonb),
      nullif(c->>'due_at', '')::timestamptz,
      coalesce(nullif(c->>'extra_min', '')::int, 0),
      nullif(c->>'snooze_at', '')::timestamptz,
      coalesce((c->>'done')::boolean, false),
      coalesce((c->>'deleted')::boolean, false),
      coalesce(nullif(c->>'updated_ms', '')::bigint, 0),
      clock_timestamp(), '{}', false)
    on conflict (id) do update set
      sent = case
               when r.due_at is distinct from excluded.due_at
                 or r.extra_min <> excluded.extra_min
                 or (r.done and not excluded.done)
               then '{}'::int[] else r.sent end,
      snooze_sent = case when r.snooze_at is distinct from excluded.snooze_at then false else r.snooze_sent end,
      data = excluded.data,
      due_at = excluded.due_at,
      extra_min = excluded.extra_min,
      snooze_at = excluded.snooze_at,
      done = excluded.done,
      deleted = excluded.deleted,
      updated_ms = excluded.updated_ms,
      server_at = excluded.server_at
    where excluded.updated_ms > r.updated_ms;
  end loop;

  cur := clock_timestamp();
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', id, 'data', data, 'done', done, 'deleted', deleted, 'updated_ms', updated_ms) order by server_at), '[]'::jsonb)
    into items
    from vr_reminders
   where p_since is null or server_at > p_since;

  return jsonb_build_object('cursor', cur, 'items', items);
end;
$$;

-- Called every 30 s. Picks reminders that need an alert now and marks them as sent.
-- Alerts: 15, 10, 5 and 1 minute before (plus an optional extra early alert).
drop function if exists public.vr_due(timestamptz);
create or replace function public.vr_due(p_key text default null, p_now timestamptz default now())
returns table (id text, data jsonb, mins numeric, kind text)
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  m numeric;
  offs int[];
  elig int[];
begin
  if p_key is null or p_key is distinct from (select s.v #>> '{}' from vr_state s where s.k = 'cron_key') then
    raise exception 'forbidden';
  end if;
  for r in
    select * from vr_reminders t
     where not t.done and not t.deleted and t.due_at is not null
       and t.due_at > p_now - interval '2 minutes'
       and t.due_at <= p_now + make_interval(mins => greatest(16, t.extra_min + 1))
     for update skip locked
  loop
    m := extract(epoch from (r.due_at - p_now)) / 60.0;
    offs := array[15, 10, 5, 1];
    if r.extra_min > 15 then offs := array[r.extra_min] || offs; end if;
    select array_agg(x order by x) into elig
      from unnest(offs) as x
     where m <= x and not (x = any (r.sent));
    if elig is not null then
      update vr_reminders t set sent = (select array_agg(distinct y) from unnest(r.sent || elig) as y) where t.id = r.id;
      id := r.id; data := r.data; mins := m; kind := 'before';
      return next;
    end if;
  end loop;

  for r in
    select * from vr_reminders t
     where not t.done and not t.deleted and not t.snooze_sent
       and t.snooze_at is not null and t.snooze_at <= p_now and t.snooze_at > p_now - interval '10 minutes'
     for update skip locked
  loop
    update vr_reminders t set snooze_sent = true where t.id = r.id;
    id := r.id; data := r.data; mins := extract(epoch from (r.due_at - p_now)) / 60.0; kind := 'snooze';
    return next;
  end loop;

  insert into vr_state (k, v, at) values ('last_tick', to_jsonb(p_now), now())
    on conflict (k) do update set v = excluded.v, at = excluded.at;
  delete from vr_auth_fails where at < now() - interval '1 day';
end;
$$;

-- Wrong-PIN counter (locks server login after 10 wrong tries in 15 minutes).
create or replace function public.vr_auth(p_ok boolean)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare n int;
begin
  if not p_ok then insert into vr_auth_fails default values; end if;
  select count(*) into n from vr_auth_fails where at > now() - interval '15 minutes';
  return n;
end;
$$;

-- Server keys are created by the server function on first start and kept here (service role only).
create or replace function public.vr_get_secrets()
returns jsonb
language sql
security definer
set search_path = public
as $$
  select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) from vr_state where k in ('vapid', 'session');
$$;
create or replace function public.vr_init_secrets(p_vapid jsonb, p_session text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into vr_state (k, v) values ('vapid', p_vapid) on conflict (k) do nothing;
  insert into vr_state (k, v) values ('session', to_jsonb(p_session)) on conflict (k) do nothing;
  return vr_get_secrets();
end;
$$;

-- Starts the 30-second alert timer (called by the server function itself).
create or replace function public.vr_setup_cron(p_url text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare ckey text;
begin
  if p_url !~ '^https://[a-z0-9-]+\.supabase\.co/functions/v1/vr-api/tick$' then return 'bad url: ' || p_url; end if;
  if to_regnamespace('cron') is null then return 'pg_cron missing'; end if;
  if to_regnamespace('net') is null then return 'pg_net missing'; end if;
  select s.v #>> '{}' into ckey from vr_state s where s.k = 'cron_key';
  perform cron.schedule('vr-tick', '30 seconds',
    format($f$select net.http_post(url := %L, headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', %L), body := '{}'::jsonb, timeout_milliseconds := 25000)$f$, p_url, ckey));
  return 'scheduled every 30 seconds';
exception when others then
  return 'cron error: ' || sqlerrm;
end;
$$;

-- Status for the Settings screen.
create or replace function public.vr_status()
returns jsonb
language sql
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'last_tick', (select at from vr_state where k = 'last_tick'),
    'reminders', (select count(*) from vr_reminders where not deleted),
    'upcoming',  (select count(*) from vr_reminders where not deleted and not done and due_at > now()),
    'devices',   (select coalesce(jsonb_agg(jsonb_build_object('device', device, 'since', created_at, 'last_ok', last_ok, 'last_err', last_err) order by created_at), '[]'::jsonb) from vr_push_subs)
  );
$$;

revoke all on function public.vr_sync(jsonb, timestamptz), public.vr_due(text, timestamptz), public.vr_auth(boolean), public.vr_status(),
  public.vr_get_secrets(), public.vr_init_secrets(jsonb, text), public.vr_setup_cron(text) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.vr_sync(jsonb, timestamptz), public.vr_due(text, timestamptz), public.vr_auth(boolean), public.vr_status(),
      public.vr_get_secrets(), public.vr_init_secrets(jsonb, text), public.vr_setup_cron(text) to service_role;
    grant all on public.vr_reminders, public.vr_push_subs, public.vr_auth_fails, public.vr_state to service_role;
    grant usage, select on sequence public.vr_auth_fails_id_seq to service_role;
  end if;
end $$;
