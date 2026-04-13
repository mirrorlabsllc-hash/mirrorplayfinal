-- Tighten scenario visibility so only authenticated users can read scenarios by scope.
-- Built-ins remain visible to all authenticated users; custom rows are owner-scoped.

alter table public.scenarios
  enable row level security;

drop policy if exists "scenarios_select_public" on public.scenarios;
drop policy if exists "scenarios_read_all" on public.scenarios;

drop policy if exists "scenarios_select_owned_or_builtin" on public.scenarios;
create policy "scenarios_select_owned_or_builtin"
  on public.scenarios
  for select
  to authenticated
  using (coalesce(is_custom, false) = false OR created_by = auth.uid());
