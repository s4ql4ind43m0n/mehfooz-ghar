# Setup

## What runs today
The database layer: migrations, row-level security, seed data and their tests. The web app is not built yet ([PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) §3).

## Prerequisites
- Docker (Desktop or Engine) with Compose v2
- Python 3.11 or newer
- `make`

## From a clean clone
```bash
make db-up    # starts postgres:17 on localhost:54329 and waits until it is healthy
make test     # creates .venv, installs pytest + psycopg, runs the suite
make db-down  # removes the container and its data
```

`make test` drops and recreates a database named `mehfooz_ghar_test` on that server, applies `tests/db/supabase_shim.sql` (a stand-in for Supabase's `auth` schema and roles), every file in `supabase/migrations/` in name order, then `supabase/seed.sql`.

To use another disposable server: `MG_TEST_DATABASE_URL=postgresql://user:pass@host:port/postgres make test`. Never point it at a database you care about: the suite drops its test database.

## With the Supabase CLI (optional)
The same migrations and seed run unchanged on Supabase's local stack:
```bash
supabase init     # once; keeps the existing supabase/migrations
supabase start
supabase db reset # applies migrations + seed.sql
```
Add the custom access-token hook from [architecture/supabase-plan.md](architecture/supabase-plan.md) before testing the app against it; without it the JWT has no `user_role` and RLS treats signed-in users as role `unknown`.

## Troubleshooting
| Symptom | Fix |
| --- | --- |
| `connection refused` on 54329 | `make db-up`; check `docker ps` |
| `role "anon" does not exist` | The shim was not applied; run through `make test`, not a bare `psql` |
| Tests fail after editing a migration | The suite rebuilds from empty each run; read the first error, it names the statement |
