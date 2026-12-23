-- Етап 3: нагадування. Виконати один раз після 0001_init.sql.

-- За скільки хвилин нагадувати: 7 днів, 3 дні, 1 день, 3 години.
alter table public.profiles
  add column reminders_enabled boolean not null default true,
  add column reminder_offsets int[] not null default '{10080,4320,1440,180}'
    check (
      cardinality(reminder_offsets) <= 10 and array_position(reminder_offsets, null) is null
      and 5 <= all (reminder_offsets) and 43200 >= all (reminder_offsets)
    );

-- null: як у профілі, порожній список: не нагадувати про цей дедлайн.
alter table public.deadlines
  add column reminder_offsets int[]
    check (
      cardinality(reminder_offsets) <= 10 and array_position(reminder_offsets, null) is null
      and 5 <= all (reminder_offsets) and 43200 >= all (reminder_offsets)
    );

-- Пристрої, на які надсилати сповіщення.
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Лише справжні служби сповіщень, щоб сервер не надсилав запити на довільні адреси
  endpoint text not null unique check (
    char_length(endpoint) <= 1000 and endpoint ~
    '^https://(fcm\.googleapis\.com|jmt17\.google\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/'
  ),
  key text not null check (char_length(key) <= 200),
  auth text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- Журнал: те саме нагадування не надсилається двічі, а після зміни дати спрацює знову.
create table public.sent_reminders (
  deadline_id uuid not null references public.deadlines (id) on delete cascade,
  due_at timestamptz not null,
  offset_minutes int not null,
  sent_at timestamptz not null default now(),
  primary key (deadline_id, due_at, offset_minutes)
);

alter table public.push_subscriptions enable row level security;
alter table public.sent_reminders enable row level security;
revoke all on public.push_subscriptions, public.sent_reminders from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;
grant select, delete on public.push_subscriptions, public.sent_reminders to service_role;

create policy "own devices: read" on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "own devices: delete" on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));

-- Службові значення. Схема private недоступна через API.
create schema private;
revoke all on schema private from public;
create table private.app_config (key text primary key, value text not null);
alter table private.app_config enable row level security;
insert into private.app_config
  values ('cron_secret', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));

-- Прив'язує пристрій до поточного користувача, навіть якщо раніше ним користувався інший.
create function public.save_push_subscription(p_endpoint text, p_key text, p_auth text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from public.push_subscriptions where endpoint = p_endpoint;
  -- Не більше 10 пристроїв: найстаріші відпадають
  delete from public.push_subscriptions where id in (
    select id from public.push_subscriptions where user_id = auth.uid() order by created_at desc offset 9
  );
  insert into public.push_subscriptions (user_id, endpoint, key, auth)
    values (auth.uid(), p_endpoint, p_key, p_auth);
end;
$$;

create function public.vapid_public_key() returns text
language sql stable security definer set search_path = ''
as $$ select value from private.app_config where key = 'vapid_public' $$;

-- Далі - лише для сервера.
create function public.reminder_config() returns jsonb
language sql stable security definer set search_path = ''
as $$ select jsonb_object_agg(key, value) from private.app_config $$;

create function public.save_vapid_keys(p_public text, p_private text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  -- Обидва ключі або жодного: паралельний запуск не змішає дві пари
  perform pg_advisory_xact_lock(7201);
  if not exists (select 1 from private.app_config where key = 'vapid_public') then
    insert into private.app_config values ('vapid_public', p_public), ('vapid_private', p_private);
  end if;
end;
$$;

-- Знаходить нагадування, час яких настав, і одразу позначає їх надісланими.
-- Запас в 1 годину: якщо сервер був недоступний, нагадування прийде із запізненням.
create function public.claim_due_reminders(p_now timestamptz default now())
returns table (
  deadline_id uuid, due_at timestamptz, offset_minutes int,
  title text, subject text, timezone text, subscriptions jsonb
)
language sql security definer set search_path = ''
as $$
  with due as (
    select d.id, d.due_at, o.minutes, d.user_id, d.title, s.name, p.timezone
    from public.deadlines d
    join public.profiles p on p.user_id = d.user_id and p.reminders_enabled
    left join public.subjects s on s.id = d.subject_id
    cross join lateral (
      select distinct unnest(coalesce(d.reminder_offsets, p.reminder_offsets)) as minutes
    ) o
    where d.completed_at is null
      and d.due_at > p_now and d.due_at <= p_now + interval '30 days'
      and d.due_at - make_interval(mins => o.minutes) between p_now - interval '1 hour' and p_now
      -- Дедлайн додали вже після цього моменту: нагадування пропущене
      and d.created_at <= d.due_at - make_interval(mins => o.minutes)
      and exists (select 1 from public.push_subscriptions x where x.user_id = d.user_id)
  ), claimed as (
    insert into public.sent_reminders as r (deadline_id, due_at, offset_minutes)
    select due.id, due.due_at, due.minutes from due
    on conflict do nothing
    returning r.deadline_id, r.due_at, r.offset_minutes
  )
  select c.deadline_id, c.due_at, c.offset_minutes, due.title, due.name, due.timezone,
    (select jsonb_agg(jsonb_build_object('id', x.id, 'endpoint', x.endpoint, 'key', x.key, 'auth', x.auth))
     from public.push_subscriptions x where x.user_id = due.user_id)
  from claimed c
  join due on due.id = c.deadline_id and due.due_at = c.due_at and due.minutes = c.offset_minutes
$$;

revoke execute on function
  public.save_push_subscription(text, text, text), public.vapid_public_key(), public.reminder_config(),
  public.save_vapid_keys(text, text), public.claim_due_reminders(timestamptz)
  from public, anon, authenticated;
grant execute on function public.save_push_subscription(text, text, text), public.vapid_public_key() to authenticated;
grant execute on function
  public.reminder_config(), public.save_vapid_keys(text, text), public.claim_due_reminders(timestamptz)
  to service_role;
