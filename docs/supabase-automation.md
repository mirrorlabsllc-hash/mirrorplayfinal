# Supabase Automation

Mirror Play now uses the Supabase CLI workflow as the database source of truth.

## Prerequisites

- Docker Desktop installed and running
- `pnpm` available via `corepack`
- Supabase access token only when linking or pushing to a hosted project

## Local Workflow

```bash
pnpm db:start
pnpm db:reset
pnpm db:status
pnpm db:types
pnpm db:stop
```

## Remote Workflow

```bash
pnpm db:link
pnpm db:push
pnpm db:push:seed
```

## Migration Workflow

Create a new migration:

```bash
pnpm db:new <migration-name>
```

Then update both:

- `supabase/migrations/*.sql`
- `lib/db/src/schema/*`

Keep them aligned so the agent/backend code and the deployed database do not drift.

## Current Baseline

- `supabase/migrations/20260327193000_initial_mirror_play.sql`
- `supabase/seed.sql`
- Mirror Play tables for profiles, sessions, and turns

## Notes

- `@workspace/db` no longer treats `drizzle-kit push` as the deployment path.
- Supabase migrations are the authoritative schema for environment creation.
- Drizzle remains the shared TypeScript schema surface for application code.
