create table if not exists public.onboarding_data (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists onboarding_data_user_id_idx on public.onboarding_data (user_id);

alter table public.onboarding_data enable row level security;

drop policy if exists "onboarding_data_select_own" on public.onboarding_data;
create policy "onboarding_data_select_own"
on public.onboarding_data
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "onboarding_data_insert_own" on public.onboarding_data;
create policy "onboarding_data_insert_own"
on public.onboarding_data
for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "onboarding_data_update_own" on public.onboarding_data;
create policy "onboarding_data_update_own"
on public.onboarding_data
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);
