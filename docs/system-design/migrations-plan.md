# migrations plan — mehfooz ghar

How the schema in `database-schema.md` is stood up from an empty database,
in order. This is the **build sequence**, not new DDL — every statement
referenced here is defined in `database-schema.md` (the shape source of
truth). It exists so an engineer can create the migration files in an order
that never forward-references a missing table, extension, enum, or helper
function.

## approach (from the architecture docs)

Per `environments-and-operations.md` §2–3 and ADR-11/12:

- Every schema change is a file in **`supabase/migrations/`**, applied in
  the same order to every tier via `supabase db push`; CI runs
  `supabase db reset` against a throwaway Postgres to prove the whole
  sequence replays from empty on every PR.
- **Forward-only.** A broken migration is fixed by a *new* migration, never
  by hand-editing a live DB or `git revert` against Postgres.
- Reference/seed data lives in **`supabase/seed.sql`**, loaded automatically
  by `supabase db reset` (local + CI + staging). Contents are enumerated in
  `seed-data.md`.
- Migration files are timestamp-prefixed (`<utc>_<slug>.sql`); the ordinal
  groups below map to that ordering. Grouping is logical — several small
  groups may share one file, or one group may be split — but the **relative
  order must hold** because it is FK-dependency order.

## ordering principle

A table is created only after every table it references by FK exists, and
after every enum type, extension, and helper function it uses. Three
consequences drive the sequence:

1. **Extensions and enums first** — types and `gen_random_uuid()` /
   `tstzrange` exclusion support must exist before any `CREATE TABLE`.
2. **Catalog before identity before everything transactional** — `cities`
   is referenced by `profiles` (`database-schema.md` §1.1 note), and
   `profiles` is referenced by nearly every other table as an actor FK.
3. **Shared functions before the triggers/policies that call them** —
   `set_updated_at()`, the append-only guards, and the RLS helper functions
   (`is_admin_or_hr()`, `owns_client_row()`, `owns_worker_row()`) are used
   across many tables, so they are defined once up front.

## migration groups (in order)

| # | migration | creates | depends on | notes |
|---|---|---|---|---|
| 00 | `extensions_and_helpers` | `pgcrypto`, `btree_gist`; shared functions `set_updated_at`, `reject_verifications_mutation`, `guard_ledger_columns`, `appointment_status_guard`, `recompute_worker_rating`, `emit_admin_action`; RLS helpers `is_admin_or_hr`, `owns_client_row`, `owns_worker_row` | — | `btree_gist` is required for the `appointments` no-double-booking exclusion constraint (`tstzrange` + `status` GIST); `gen_random_uuid()` is core in the PG version Supabase ships but `pgcrypto` is enabled for parity. Helpers are `create or replace` so later migrations can refine bodies. `emit_admin_action` (§11.1) can be *defined* here even though it inserts into `admin_actions` — plpgsql defers table resolution to call time — but the **triggers** that call it are attached in group 12 (see note). |
| 01 | `enums` | all `CREATE TYPE ... AS ENUM` from §0 | 00 | Enums are types, not rows — no seed. Growing an enum later is its own migration (`ALTER TYPE ... ADD VALUE`). |
| 02 | `catalog` | `cities`, `city_areas`, `categories`, `subcategories`, `credentials` | 01 | Pure reference tables, no FK to `profiles`. `city_areas.city_id → cities`, `subcategories.category_id → categories`, `credentials.service_family → service_family` enum (01). RLS = family a. `credentials` must precede `vetting` (04) because `verifications.credential_id → credentials`. |
| 03 | `identity` | `profiles`, `client_addresses` | 02 | `profiles.city_id → cities`; the signup trigger on `auth.users` inserts a `profiles` row. `client_addresses → profiles, cities`. RLS: profiles family a/b hybrid (per §1.1), client_addresses family b. |
| 04 | `vetting` | `worker_applications`, `worker_application_subcategories`, `application_documents`, `verifications` | 02, 03 | `worker_applications → cities`; join → `subcategories`; `verifications.verified_by → profiles`, `verifications.credential_id → credentials` (02). `verifications` append-only trigger attached here. RLS = family c (admin/hr only). |
| 05 | `worker_profiles` | `worker_profiles`, `worker_subcategories`, `worker_service_areas`, `availability_windows`, **views** `worker_public_profiles` + `worker_public_credentials` | 02, 04 | `worker_profiles.id → profiles.id` (1:1) and `→ worker_applications`. Views created last in this group: `worker_public_profiles` joins `worker_profiles` + `profiles`; `worker_public_credentials` (§4.2b) joins `verifications` (04) + `credentials` (02) + `worker_applications` (04) + `worker_profiles`, so all four must exist first. Both `grant select … to anon, authenticated`. |
| 06 | `bookings` | `appointments`, `shift_events` | 05 | `appointments → profiles, worker_profiles, subcategories, cities`. Exclusion constraint (needs `btree_gist` from 00) + `appointment_status_guard` trigger attached here. `shift_events → appointments, profiles`. |
| 07 | `placement_special` | `permanent_staff_requests`, `permanent_staff_candidates`, `special_job_applications` | 06 | all → `profiles`/`worker_profiles`/`subcategories`. |
| 08 | `interviews_consent` | `interviews`, `consents`, `recordings` | 07 | `interviews` FKs into `worker_profiles`, `worker_applications`, `permanent_staff_requests`, `special_job_applications` (all now exist) — this group must follow 04–07. `consents` append-only trigger; `recordings` reserved (no MVP writer). |
| 09 | `reviews` | `reviews` | 06 | `reviews → appointments (unique), profiles, worker_profiles`. `recompute_worker_rating` trigger (updates `worker_profiles.rating_avg/count`) attached here — depends on 05 existing. |
| 10 | `payments_commission` | `payments`, `disputes`, `commission_rates`, `commission_ledger` | 07, 09 | `payments → appointments | permanent_staff_requests` (scope check). `disputes → appointments, payments, profiles`. `commission_ledger → payments, commission_rates, worker_profiles`; `guard_ledger_columns` trigger + partial unique on open `commission_rates` attached here. |
| 11 | `notifications` | `notifications` | 03 | `→ profiles`; service-role insert only. |
| 12 | `audit` | `admin_actions`; **all `emit_admin_action` triggers** (on `reviews.moderation_status`, `categories`, `subcategories`, `commission_rates`, `disputes.status`) | 02, 03, 05, 09, 10 | append-only trigger; generic `target_type`/`target_id`. The audit **triggers** land here — *after* `admin_actions` and after each target table (`reviews` §09, catalog §02, `commission_rates`/`disputes` §10) exist — so they never fire an insert into a not-yet-created `admin_actions`. |
| 13 | `rls_policies` | `ENABLE ROW LEVEL SECURITY` + policies for every table | 00–12 | Can be co-located per-table instead; kept as one group here to make the "default deny, then explicit grants" review a single diff. Ships with pgTAP deny-case tests (`environments-and-operations.md` §ci). |
| 14 | `webhooks_and_hooks` | DB-webhook config for `create-interview-room`, `notify`, `commission-calc`; Custom Access Token hook; Send-SMS auth hook | 06, 08, 10 | Partly Supabase dashboard/config rather than SQL — documented here so the dependency (webhooks fire only on tables that already exist) is explicit. |
| — | `seed.sql` | reference data | 02, 10 | Not a migration; loaded by `supabase db reset`. See `seed-data.md`. Needs `cities`/`categories`/`subcategories`/`city_areas`/`credentials` (02) and `commission_rates` (10) to exist. |

## where each cross-cutting concern lands

- **RLS**: `alter table … enable row level security` belongs with the
  table's own migration (so a table is never briefly live without RLS);
  the *policies* are consolidated in group 13 for reviewability. Either way,
  the **helper functions they reference (group 00) must precede them** — a
  policy calling `is_admin_or_hr()` fails to create if the function is
  absent.
- **Triggers**: attached in the same migration as the table they guard
  (`appointment_status_guard` in 06, `guard_ledger_columns` in 10, the
  append-only guards in 04/08/12, `set_updated_at` on every mutable table),
  because a trigger's `CREATE` needs its target table and its function
  (group 00) to already exist.
- **The `updated_at` trigger** is wired per mutable table right after each
  `CREATE TABLE`; it is not a single global migration because Postgres
  triggers are per-table.
- **Seed data** loads last, after all reference tables and
  `commission_rates` exist. Seeds are written as idempotent upserts
  (`insert … on conflict (slug|name|(city_id,name)) do nothing`) so
  `supabase db reset` and re-runs are safe.

## representative snippets

**Group 00 — the one extension the schema can't skip:**
```sql
create extension if not exists btree_gist;   -- required by the appointments
                                              -- exclusion constraint (§ business-layer §2)
create extension if not exists pgcrypto;
```

**Group 06 — table, then its guard trigger, in one migration:**
```sql
create table appointments ( ... );            -- full DDL in database-schema.md §5.1
alter table appointments add constraint no_double_booking
  exclude using gist (
    worker_id with =,
    tstzrange(accepted_start, accepted_end) with &&
  ) where (status in ('accepted','in_progress'));
create trigger trg_appointment_status_guard
  before update on appointments
  for each row execute function appointment_status_guard();
create trigger trg_appointments_updated_at
  before update on appointments
  for each row execute function set_updated_at();
```

**Group 13 — default-deny made explicit before any grant:**
```sql
alter table appointments enable row level security;
-- no policy yet = no access; then the explicit grants:
create policy appt_select_participants on appointments for select
  using (owns_client_row(client_id) or owns_worker_row(worker_id) or is_admin_or_hr());
-- … insert/update policies per interface-design.md §2
```

**`seed.sql` — idempotent reference load (excerpt; full sets in seed-data.md):**
```sql
insert into cities (name, is_launched) values
  ('Lahore', true), ('Karachi', false), ('Islamabad', false), ('Rawalpindi', false)
on conflict (name) do nothing;
```

## verification that the sequence is complete

The sequence is correct iff `supabase db reset` on a clean database
replays 00→14 + `seed.sql` with zero errors — this is exactly the CI gate
in `environments-and-operations.md` §3 (`ci.yml` step 2). Any FK, enum,
extension, or function ordered after its first use will fail that reset,
which is the intended fast feedback.
