-- Add slug and title columns to scenarios table.
-- slug mirrors the existing id value; title mirrors the existing name value.
-- This creates a single source of truth: slug for routing, title for display.

alter table public.scenarios add column if not exists slug text;
alter table public.scenarios add column if not exists title text;

-- Populate from existing data
update public.scenarios set slug = id where slug is null;
update public.scenarios set title = name where title is null;

-- Make non-nullable
alter table public.scenarios alter column slug set not null;
alter table public.scenarios alter column title set not null;

-- Unique index on slug for fast lookups
create unique index if not exists scenarios_slug_idx on public.scenarios (slug);
