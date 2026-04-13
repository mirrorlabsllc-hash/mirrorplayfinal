-- Add ownership metadata for user-created custom scenarios.

alter table public.scenarios
  add column if not exists created_by uuid references auth.users (id) on delete set null;

alter table public.scenarios
  add column if not exists is_custom boolean;

update public.scenarios set is_custom = false where is_custom is null;
update public.scenarios set created_by = null where created_by is null;

alter table public.scenarios
  alter column is_custom set not null,
  alter column is_custom set default false;

create index if not exists scenarios_created_by_idx
  on public.scenarios (created_by)
  where created_by is not null;

create index if not exists scenarios_is_custom_idx
  on public.scenarios (is_custom);

-- Replace legacy public select policy with scoped read policy.
drop policy if exists "scenarios_select_public" on public.scenarios;
create policy "scenarios_select_owned_or_builtin"
  on public.scenarios
  for select
  to authenticated
  using (coalesce(is_custom, false) = false OR created_by = auth.uid());

-- Restrict scenario writes to owner-owned custom rows.
drop policy if exists "scenarios_insert_public" on public.scenarios;
create policy "scenarios_insert_own_custom"
  on public.scenarios
  for insert
  to authenticated
  with check (created_by = auth.uid() AND is_custom = true);

drop policy if exists "scenarios_update_public" on public.scenarios;
create policy "scenarios_update_own_custom"
  on public.scenarios
  for update
  to authenticated
  using (created_by = auth.uid() AND is_custom = true)
  with check (created_by = auth.uid() AND is_custom = true);

drop policy if exists "scenarios_delete_public" on public.scenarios;
create policy "scenarios_delete_own_custom"
  on public.scenarios
  for delete
  to authenticated
  using (created_by = auth.uid() AND is_custom = true);