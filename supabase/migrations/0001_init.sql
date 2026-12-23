-- Етап 1: профілі, предмети, дедлайни.
-- Виконати один раз у Supabase: SQL Editor -> New query -> вставити -> Run.

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  timezone text not null default 'Europe/Kyiv',
  -- true: часовий пояс береться з пристрою, false: користувач обрав його сам
  timezone_auto boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  color text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now(),
  -- потрібно для складеного зовнішнього ключа в deadlines
  unique (id, user_id)
);

create table public.deadlines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  due_at timestamptz not null,
  note text not null default '' check (char_length(note) <= 5000),
  url text check (url is null or (url ~* '^https?://' and char_length(url) <= 2000)),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  -- Пара (предмет, власник) не дає прив'язати дедлайн до чужого предмета.
  -- Після видалення предмета дедлайн лишається без предмета.
  foreign key (subject_id, user_id) references public.subjects (id, user_id)
    on delete set null (subject_id)
);

create index subjects_user_idx on public.subjects (user_id);
create index deadlines_user_due_idx on public.deadlines (user_id, due_at);
create index deadlines_subject_idx on public.deadlines (subject_id, user_id);

-- Профіль створюється автоматично під час першого входу.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Доступ: лише для тих, хто увійшов, і лише до власних рядків.
alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.deadlines enable row level security;

revoke all on public.profiles, public.subjects, public.deadlines from anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.subjects, public.deadlines to authenticated;

create policy "own profile: read" on public.profiles
  for select to authenticated using (user_id = (select auth.uid()));
create policy "own profile: update" on public.profiles
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "own subjects" on public.subjects
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "own deadlines" on public.deadlines
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Миттєва синхронізація між пристроями.
alter publication supabase_realtime add table public.profiles, public.subjects, public.deadlines;
