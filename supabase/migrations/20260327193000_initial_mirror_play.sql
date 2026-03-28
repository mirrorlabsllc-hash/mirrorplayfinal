create extension if not exists pgcrypto with schema extensions;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create type public.mirror_play_session_status as enum (
  'active',
  'completed',
  'abandoned'
);

create table public.mirror_play_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  profile jsonb not null default '{}'::jsonb,
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.mirror_play_sessions (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  scenario_id text not null,
  scenario_version text,
  status public.mirror_play_session_status not null default 'active',
  emotional_state jsonb not null default '{}'::jsonb,
  topics jsonb not null default '[]'::jsonb,
  history jsonb not null default '[]'::jsonb,
  last_meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create table public.mirror_play_turns (
  id uuid primary key default extensions.gen_random_uuid(),
  session_id uuid not null references public.mirror_play_sessions (id) on delete cascade,
  turn_number integer not null,
  user_input text not null,
  assistant_response text not null,
  updated_state jsonb not null default '{}'::jsonb,
  updated_topics jsonb not null default '[]'::jsonb,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint mirror_play_turns_session_turn_number_key unique (session_id, turn_number)
);

create index mirror_play_sessions_user_created_at_idx
  on public.mirror_play_sessions (user_id, created_at desc);

create index mirror_play_sessions_status_created_at_idx
  on public.mirror_play_sessions (status, created_at desc);

create index mirror_play_turns_session_created_at_idx
  on public.mirror_play_turns (session_id, created_at asc);

create trigger set_mirror_play_profiles_updated_at
before update on public.mirror_play_profiles
for each row
execute function public.set_updated_at();

create trigger set_mirror_play_sessions_updated_at
before update on public.mirror_play_sessions
for each row
execute function public.set_updated_at();

alter table public.mirror_play_profiles enable row level security;
alter table public.mirror_play_sessions enable row level security;
alter table public.mirror_play_turns enable row level security;

create policy "mirror_play_profiles_select_own"
  on public.mirror_play_profiles
  for select
  using (auth.uid() = user_id);

create policy "mirror_play_profiles_insert_own"
  on public.mirror_play_profiles
  for insert
  with check (auth.uid() = user_id);

create policy "mirror_play_profiles_update_own"
  on public.mirror_play_profiles
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "mirror_play_profiles_delete_own"
  on public.mirror_play_profiles
  for delete
  using (auth.uid() = user_id);

create policy "mirror_play_sessions_select_own"
  on public.mirror_play_sessions
  for select
  using (auth.uid() = user_id);

create policy "mirror_play_sessions_insert_own"
  on public.mirror_play_sessions
  for insert
  with check (auth.uid() = user_id);

create policy "mirror_play_sessions_update_own"
  on public.mirror_play_sessions
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "mirror_play_sessions_delete_own"
  on public.mirror_play_sessions
  for delete
  using (auth.uid() = user_id);

create policy "mirror_play_turns_select_own"
  on public.mirror_play_turns
  for select
  using (
    exists (
      select 1
      from public.mirror_play_sessions session
      where session.id = mirror_play_turns.session_id
        and session.user_id = auth.uid()
    )
  );

create policy "mirror_play_turns_insert_own"
  on public.mirror_play_turns
  for insert
  with check (
    exists (
      select 1
      from public.mirror_play_sessions session
      where session.id = mirror_play_turns.session_id
        and session.user_id = auth.uid()
    )
  );

create policy "mirror_play_turns_update_own"
  on public.mirror_play_turns
  for update
  using (
    exists (
      select 1
      from public.mirror_play_sessions session
      where session.id = mirror_play_turns.session_id
        and session.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.mirror_play_sessions session
      where session.id = mirror_play_turns.session_id
        and session.user_id = auth.uid()
    )
  );

create policy "mirror_play_turns_delete_own"
  on public.mirror_play_turns
  for delete
  using (
    exists (
      select 1
      from public.mirror_play_sessions session
      where session.id = mirror_play_turns.session_id
        and session.user_id = auth.uid()
    )
  );
