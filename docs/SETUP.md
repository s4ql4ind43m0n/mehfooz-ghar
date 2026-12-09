# Setup

## What runs today
- The database layer: migrations, row-level security, the role-claim hook, seed data and their tests.
- The web app in `web/` (Next.js 15): home, service catalogue, worker directory with a city filter, worker profiles with reviews, client sign-up, log-in and log-out, and a placeholder home for each role. Booking, applications and the HR queue come next ([ROADMAP.md](../ROADMAP.md)).

## Prerequisites
- Docker (Desktop or Engine) with Compose v2
- Python 3.11 or newer
- `make`
- Node.js 20 or newer, for the web app
- About 6 GB of free disk for the Supabase local stack's images

## From a clean clone
```bash
make db-up    # starts postgres:17 on localhost:54329 and waits until it is healthy
make test     # creates .venv, installs pytest + psycopg, runs the suite
make db-down  # removes the container and its data
```

`make test` drops and recreates a database named `mehfooz_ghar_test` on that server, applies `tests/db/supabase_shim.sql` (a stand-in for Supabase's `auth` schema and roles), every file in `supabase/migrations/` in name order, then `supabase/seed.sql`.

To use another disposable server: `MG_TEST_DATABASE_URL=postgresql://user:pass@host:port/postgres make test`. Never point it at a database you care about: the suite drops its test database.

## Running the web app
The app needs Supabase's auth and REST API, so it runs against the Supabase local stack (Docker):
```bash
npx supabase@2.33.9 start -x studio,imgproxy,vector,logflare,edge-runtime,realtime,mailpit,postgres-meta,supavisor
npx supabase@2.33.9 db reset   # applies migrations + seed.sql
npx supabase@2.33.9 status     # shows the API URL and anon key
supabase/demo/load.sh   # optional: synthetic demo data (see below)
cp web/.env.example web/.env.local   # paste the anon key
cd web && npm ci && npm run dev      # http://localhost:3000
```
Demo data (`supabase/demo/load.sh`) is entirely synthetic and only runs against a local stack. It loads:
- 16 published workers, at least one per service, with reviews;
- worker applications in every state (new, in review, approved, rejected) with checks and sample document images marked "SAMPLE";
- bookings in every status;
- a demo HR account, `demo.hr@example.test` (id `00000000-0000-4000-8000-0000000000d1`), and a demo admin, `demo.admin@example.test` (id `00000000-0000-4000-8000-0000000000a1`).

Demo accounts have no password; set one with the admin API below.

Storage must be running (it is not excluded above): applicant documents go to the private `application-docs` bucket.

`supabase/config.toml` already turns on the custom access-token hook (`public.custom_access_token_hook`), which puts the profile's role into the JWT as `user_role`. Without it RLS treats every signed-in user as role `unknown`.

To log in as a demo worker, set a local password through Supabase Auth's admin API (the service-role key from `supabase status`; never use it in the web app):
```bash
curl -X PUT http://127.0.0.1:54321/auth/v1/admin/users/00000000-0000-4000-8000-000000000001 \
  -H "apikey: $SERVICE_ROLE_KEY" -H "Authorization: Bearer $SERVICE_ROLE_KEY" -H 'Content-Type: application/json' \
  --data '{"password":"<a local test password>","email_confirm":true}'
```
That is `demo.worker1@example.test` (Ayesha); the demo HR user is `00000000-0000-4000-8000-0000000000d1`. Keep local test logins in `supabase/demo/.demo-login.local`, which git ignores.

Accounts for workers, HR and admin are not created through sign-up (sign-up always makes a client). To try those areas locally, change a test user's role in the local database: `update profiles set role = 'hr' where id = '<user id>';`, then log in again so the token picks it up.

Web checks without the stack: `cd web && npm run typecheck && npm run lint && npm test`.

## Troubleshooting
| Symptom | Fix |
| --- | --- |
| `connection refused` on 54329 | `make db-up`; check `docker ps` |
| `role "anon" does not exist` | The shim was not applied; run through `make test`, not a bare `psql` |
| Sign-up fails with "We couldn't create the account" | Check `docker logs supabase_auth_mehfooz-ghar`; a hook error means the hook migration did not apply, run `supabase db reset` |
| Tests fail after editing a migration | The suite rebuilds from empty each run; read the first error, it names the statement |
