# database schema — mehfooz ghar

Postgres on Supabase. This file is the source of truth for DDL referenced
by `docs/architecture/system-architecture.md` and `docs/architecture/supabase-plan.md`
(those documents define the *policy and usage* architecture; this file
defines the *shape*). RLS policies below are sketches (pseudo-SQL /
comments) expressing intent; exact `USING`/`WITH CHECK` clauses and the
custom-claim helper functions are implementation detail for the build
phase, but the access pattern per table is fixed here.

Conventions:
- Primary keys: `id uuid primary key default gen_random_uuid()`.
- All tables have `created_at timestamptz not null default now()`; mutable
  tables also have `updated_at timestamptz not null default now()`
  maintained by a `set_updated_at()` trigger.
- Money: `numeric(10,2)`, currency implicitly PKR (single-currency MVP).
- Foreign keys default `on delete restrict` unless noted — this system
  prefers status transitions and audit trails over deletes (FR-3,
  trust/auditability NFR). A handful of purely local join/detail rows use
  `on delete cascade` from their obvious parent (noted per table).
- RLS is enabled on every table with **no default policy** (default deny).
  `auth.jwt() ->> 'user_role'` is the role claim (see supabase-plan.md).
  Helper functions assumed at build time: `auth.uid()` (Supabase built-in),
  `is_admin_or_hr()`, `owns_client_row(client_id)`, `owns_worker_row(worker_id)`.
- Enum types are Postgres `CREATE TYPE ... AS ENUM`. Growing an enum is a
  migration; where a value set is expected to grow fast (e.g. task/service
  types beyond MVP) a lookup table is used instead.

---

## 0. enums

```sql
create type user_role as enum ('client', 'worker', 'admin', 'hr', 'owner');

create type gender as enum ('male', 'female', 'other', 'prefer_not_to_say');

create type application_status as enum
  ('pending_review', 'in_review', 'approved', 'rejected');

create type verification_method as enum
  ('manual_everisys', 'sms_8009', 'verisys_api', 'esahulat_biometric', 'credential', 'reference', 'hr_interview');
-- manual_everisys = NADRA online e-Verisys portal check (admin-run, MVP);
-- sms_8009        = NADRA SMS-8009 identity check (admin-run, MVP);
-- verisys_api     = automated Verisys API (phase 2, ADR-08).
-- The two manual values replace the earlier single `manual_nadra` so the
-- admin recorder (APP-25) can log *which* manual channel was used; the
-- approval gate treats all three NADRA-family passes equivalently (see
-- business-layer-design.md §3). Coordinated with ADR-08 (integrations.md §7.1).

create type verification_result as enum ('pass', 'fail', 'inconclusive');

create type worker_profile_status as enum
  ('unpublished', 'published', 'suspended', 'terminated');

create type rate_unit as enum ('hourly', 'per_shift', 'monthly');

create type appointment_status as enum
  ('requested', 'accepted', 'rejected', 'cancelled', 'in_progress', 'completed', 'rated');

create type permanent_request_status as enum
  ('submitted', 'under_review', 'candidates_proposed', 'interviewing', 'placed', 'closed');

create type special_job_status as enum
  ('submitted', 'triaged', 'matched', 'closed');

create type interview_status as enum
  ('requested', 'scheduled', 'in_progress', 'completed', 'cancelled', 'no_show');

create type interview_context as enum
  ('standalone', 'permanent_request', 'special_job', 'hr_applicant');

create type consent_scope as enum ('data_processing', 'recording', 'marketing');

create type shift_event_type as enum
  ('on_my_way', 'arrived', 'checked_in', 'checked_out',
   'cancelled_by_worker', 'cancelled_by_client');

create type payment_method as enum ('cash', 'bank_transfer', 'wallet', 'gateway');

create type payment_status as enum ('pending', 'confirmed', 'disputed', 'refunded');

create type notification_channel as enum ('in_app', 'email', 'sms', 'whatsapp');

create type review_moderation_status as enum ('visible', 'flagged', 'hidden');

create type service_family as enum ('healthcare', 'domestic_office');

create type dispute_status as enum ('open', 'under_review', 'resolved', 'rejected');

create type dispute_reason_type as enum
  ('payment', 'service_quality', 'no_show', 'safety', 'other');
```

---

## 1. identity & profile

### 1.1 `profiles`

```sql
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role user_role not null default 'client',
  full_name text not null,
  phone text unique,
  email text unique,
  city_id uuid references cities(id),
  language_pref text not null default 'en',       -- 'en' | 'ur' (RTL-ready, P2-6)
  avatar_url text,                                  -- public storage path, nullable
  is_active boolean not null default true,          -- false on suspend/terminate
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_profiles_role on profiles(role);
create index idx_profiles_city on profiles(city_id);
```

> Note: `cities` is defined in §3; Postgres allows forward FK reference
> resolution at execution time when both `CREATE TABLE` statements run in
> the same migration, or `cities` is created first — build order should
> create `cities` before `profiles`.

**Rationale.** One row per `auth.users` id (1:1, FR-1). `role` is
mirrored into the JWT by a Custom Access Token hook at mint time — this
column is the source of truth the hook reads, never something a client
writes directly (RLS: only `service_role` and admin-invoked functions can
change `role`). Applicants (UC-01) do **not** get a `profiles` row — no
auth identity exists until `approve-worker` creates one — which is why
`worker_applications` is a fully independent table, not a pre-provisioned
profile.

**RLS.**
```
-- SELECT: self (auth.uid() = id) OR admin/hr (queue/support lookups) OR
--         anon/authenticated via the worker_public_profiles view only
--         (never this base table for cross-user reads)
-- UPDATE: self, column-restricted (full_name, phone, city_id, language_pref,
--         avatar_url) — role and is_active are admin/service-role only
-- INSERT: handled by trigger on auth.users insert (client signup) or by
--         approve-worker (service role) for workers
-- DELETE: none (deletion-on-request anonymizes via delete-user-data fn)
```

### 1.2 `client_addresses`

```sql
create table client_addresses (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references profiles(id) on delete cascade,
  label text not null,                 -- 'Home', 'Mother's house', 'Office', ...
  address text not null,
  city_id uuid not null references cities(id),
  area text,                            -- optional, aligns with city_areas.name
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_client_addresses_client on client_addresses(client_id);

-- at most one default address per client
create unique index uq_client_default_address
  on client_addresses(client_id) where is_default;
```

**Rationale — a saved-address book the screens assume but no table held.**
The client dashboard renders a "your saved addresses" utility card (APP-16)
and the booking form defaults the service address to "the client's saved
address" (APP-13). Neither had backing storage: `profiles` carries only
`city_id`, and `appointments.service_address` is a per-booking snapshot,
not a reusable source. `client_addresses` is that reusable source — the
client's *own* addresses, self-managed, distinct in privacy terms from the
deliberately-un-normalized third-party **patient** snapshot (§5.1): this is
first-party convenience data the account owner controls, so `on delete
cascade` from `profiles` is safe (removing the account removes its address
book) and, crucially, **does not rewrite history** — an appointment already
copied the address into its own immutable snapshot at booking time.
Family b (party-scoped): the client fully owns their rows (select / insert /
update / delete where `client_id = auth.uid()`); no other role needs them.

**RLS.**
```
-- SELECT/INSERT/UPDATE/DELETE: self only (client_id = auth.uid())
-- no admin/worker policy — a worker sees the address only as the snapshot
-- copied onto an accepted appointment, never the client's whole book
```

---

## 2. worker vetting pipeline

### 2.1 `worker_applications`

```sql
create table worker_applications (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  cnic_number text not null,               -- format-validated at app layer, not unique
                                            -- (re-applications after rejection are allowed)
  phone text not null,
  email text,
  gender gender not null,
  date_of_birth date not null,
  city_id uuid not null references cities(id),
  desired_service_family service_family not null,
  expected_rate numeric(10,2),
  expected_rate_unit rate_unit,
  years_experience numeric(4,1),
  cover_note text,
  status application_status not null default 'pending_review',
  rejection_reason text,
  reviewed_by uuid references profiles(id),   -- admin/hr who last actioned it
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_worker_applications_status on worker_applications(status);
create index idx_worker_applications_cnic on worker_applications(cnic_number);

create table worker_application_subcategories (
  application_id uuid not null references worker_applications(id) on delete cascade,
  subcategory_id uuid not null references subcategories(id),
  primary key (application_id, subcategory_id)
);
```

**Rationale.** Applications persist **independently of accounts** (FR-2,
UC-01's corrected postcondition: no account until approval). `cnic_number`
is intentionally not unique — a rejected applicant may reapply, and the
verification history for each attempt must remain distinct and auditable
rather than overwritten. `desired_service_family` + the join table let an
applicant apply for multiple subcategories (e.g. "caregiver" and
"housekeeper") in one intake.

### 2.2 `application_documents`

```sql
create table application_documents (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references worker_applications(id) on delete cascade,
  doc_type text not null check (doc_type in
    ('cnic_front', 'cnic_back', 'selfie', 'certificate', 'reference_letter')),
  storage_path text not null,      -- bucket application-docs, key application_id/...
  uploaded_at timestamptz not null default now()
);

create index idx_application_documents_app on application_documents(application_id);
```

**Rationale.** Metadata only — the bytes live in the private
`application-docs` Storage bucket (`supabase-plan.md` §3). Storing only
`storage_path` (never a public URL) means access is always mediated by a
freshly-minted signed URL (NFR: no document URL in logs/notifications).

### 2.3 `verifications`

```sql
create table verifications (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references worker_applications(id),
  method verification_method not null,
  result verification_result not null,
  nadra_reference text,                 -- e-Verisys transaction/reference id, nullable
  documents_checked text[],             -- doc_type values covered by this check
  credential_id uuid references credentials(id),  -- set only when method='credential': the specific
                                        -- named certificate + issuing body this check verified (catalog §3.3).
                                        -- Null for NADRA/SMS/reference/HR-interview checks. Surfaced
                                        -- public-safe via worker_public_credentials (§4.2b).
  note text not null,                   -- free-text audit note, required
  verified_by uuid not null references profiles(id),   -- admin/hr actor
  verified_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index idx_verifications_application on verifications(application_id);
create index idx_verifications_verified_by on verifications(verified_by);

-- Immutability: no UPDATE or DELETE policy exists for any role, and a
-- trigger rejects both regardless of caller (including definer-context
-- service-role calls), enforcing append-only at the database:
create function reject_verifications_mutation() returns trigger as $$
begin
  raise exception 'verifications is append-only';
end;
$$ language plpgsql;

create trigger trg_verifications_no_update
  before update or delete on verifications
  for each row execute function reject_verifications_mutation();
```

**Rationale.** This is the audit-grade record FR-3 requires: who verified
what, by which method, when, with what result — one row per check
performed, not per applicant, so a re-check (e.g. NADRA manual retry
after a network fail) is a new row, never an edit. `method` already
carries the phase-2 value (`verisys_api`) so `approve-worker`'s "all
required checks passed" logic doesn't change shape when NADRA API
verification replaces the manual step (ADR-08 in system-architecture.md).
An applicant needs **at least one NADRA-family row (`manual_everisys`,
`sms_8009`, or `verisys_api`) with `result = 'pass'`** plus, for healthcare
subcategories, a `credential` pass (PNC/council registration) before
`approve-worker` will proceed —
that gate is enforced in the Edge Function, not in SQL, since it is a
business rule over a set of rows rather than a single-row constraint.

**The credential link (`credential_id`).** A `credential`-method row now
names *which* certificate it verified, via an FK into the `credentials`
catalog (§3.3) — the missing column the public worker profile (APP-12)
needs to render a per-credential audit line ("Nursing Attendant
Certificate — Punjab Nurses Examination Board" + the date verified). It is
**nullable** because only credential-method rows carry it (NADRA/SMS/
reference/HR-interview checks have no certificate). The
"`credential_id` should be set when `method='credential'`" requiredness is
an **app-layer rule in the admin recorder (APP-25), not a DB CHECK** — a
hard constraint would block recording a credential the catalog does not yet
list, and the append-only audit table should accept the row regardless; the
public projection's `credential_id is not null` filter (§4.2b) is the gate
instead, so a credential pass never reaches the public surface *unless* it
is an explicit, catalog-backed credential (privacy-safe default). Build
order: `credentials` (§3.3) must be created before `verifications` (or in
the same migration) for this FK to resolve.

---

## 3. catalog

### 3.1 `cities`

```sql
create table cities (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,          -- 'Lahore', 'Karachi', 'Islamabad', ...
  is_launched boolean not null default false,  -- Lahore = true at MVP launch
  created_at timestamptz not null default now()
);
```

### 3.1b `city_areas`

```sql
create table city_areas (
  id uuid primary key default gen_random_uuid(),
  city_id uuid not null references cities(id),
  name text not null,                  -- 'Gulberg', 'DHA', 'Model Town', ...
  display_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (city_id, name)
);

create index idx_city_areas_city on city_areas(city_id);
```

**Rationale.** The canonical neighborhood list several screens need for a
**dropdown source** but that previously had no home: client signup and the
worker application ask for "city/area — Lahore areas only" (APP-6, APP-8),
the directory filter and profile editor offer an area select/multi-select
(APP-11, APP-21), and the schema note on `worker_service_areas.area` /
`appointments.service_area` already said the value is "seeded from a city
area list." This is that list. The transactional columns stay free-text
labels (flexibility, and history stays valid if an area is later renamed);
`city_areas` is the reference set that populates the selects and can be
validated against at the app layer. Family a (public read, admin write) —
same access class as `cities`/`categories`.

### 3.2 `categories` / `subcategories`

```sql
create table categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,           -- 'healthcare' | 'domestic-office'
  name text not null,
  family service_family not null,
  description text,
  display_order int not null default 0,
  created_at timestamptz not null default now()
);

create table subcategories (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references categories(id),
  slug text not null unique,          -- 'icu-nurse', 'housekeeper', ...
  name text not null,
  description text,
  display_order int not null default 0,
  created_at timestamptz not null default now()
);

create index idx_subcategories_category on subcategories(category_id);
```

**Rationale.** Two top-level families per corrected UC-04 (Healthcare;
Home & Office Staff), each with several subcategories (ICU nurse,
caregiver, housekeeper, ...). Admin-only writes (family a in
supabase-plan.md); public anon read.

### 3.3 `credentials`

```sql
create table credentials (
  id uuid primary key default gen_random_uuid(),
  name text not null,                  -- 'Nursing Attendant Certificate', 'PNC Registration', ...
  issuing_body text not null,          -- 'Punjab Nurses Examination Board', 'Pakistan Nursing Council', ...
  service_family service_family,       -- nullable: which family this credential belongs to
                                       -- (filters the admin recorder dropdown); null = general/cross-family
  display_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (name, issuing_body)
);

create index idx_credentials_family on credentials(service_family);
```

**Rationale — a catalog of recognized certificates, not two free-text
columns on `verifications`.** The worker public profile (APP-12) renders a
per-credential trust line — credential name + issuing body + the date the
platform verified it. That value is displayed publicly *as a verified
claim*, which is exactly why it is a controlled vocabulary rather than
free text on the verification row: an issuing body that reads "PNEB" on one
worker and "Punjab Nurses Examination Board" on another erodes the trust
surface the whole product sells, and an admin free-typing the body each
time invites exactly that drift. `credentials` is the canonical list the
admin recorder (APP-25) picks from and the public projection (§4.2b) joins
to. This is the same access class and pattern as `categories`/`cities`/
`city_areas` (family a — public anon read, admin-only write). It differs
from `city_areas` in one deliberate way: `city_areas` seeds a dropdown but
the transactional column stays free-text (an area label is internal and may
be renamed), whereas the credential link is a **hard FK**
(`verifications.credential_id`) precisely because the value is shown
publicly as a verified claim and must resolve to one authoritative catalog
row. `unique (name, issuing_body)` de-dupes the catalog; `service_family`
lets the recorder show only relevant credentials (healthcare certs for a
nurse application). The catalog grows by admin write, so a legitimate
credential not yet listed is a one-row insert, never a schema change.

**RLS.**
```
-- SELECT: anon + authenticated (family a — read by the admin recorder and,
--         indirectly, by the public via worker_public_credentials §4.2b)
-- INSERT/UPDATE: admin only (curation); is_active=false retires a credential
--         without deleting rows that verifications already point at
-- DELETE: none (retire via is_active; FKs from verifications must not dangle)
```

---

## 4. worker public profile

### 4.1 `worker_profiles`

```sql
create table worker_profiles (
  id uuid primary key references profiles(id),   -- 1:1 with the worker's profile row
  application_id uuid not null references worker_applications(id),
  bio text,
  photo_url text,                    -- public bucket profile-photos
  years_experience numeric(4,1),
  rate numeric(10,2) not null,
  rate_unit rate_unit not null default 'hourly',
  gender gender not null,
  status worker_profile_status not null default 'unpublished',
  rating_avg numeric(3,2) not null default 0,     -- maintained by trigger, see reviews
  rating_count int not null default 0,
  is_featured boolean not null default false,      -- admin-curated homepage feature flag,
                                                    -- read by sync-featured-workers (interface-design §1.10)
  suspended_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_worker_profiles_status on worker_profiles(status);
create index idx_worker_profiles_rate on worker_profiles(rate);

create table worker_subcategories (
  worker_id uuid not null references worker_profiles(id) on delete cascade,
  subcategory_id uuid not null references subcategories(id),
  primary key (worker_id, subcategory_id)
);

create table worker_service_areas (
  worker_id uuid not null references worker_profiles(id) on delete cascade,
  city_id uuid not null references cities(id),
  area text not null,        -- neighborhood/area label, free text seeded from a city area list
  primary key (worker_id, city_id, area)
);

create table availability_windows (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references worker_profiles(id) on delete cascade,
  day_of_week int not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null,
  created_at timestamptz not null default now(),
  constraint chk_availability_window check (start_time < end_time)
);

create index idx_availability_worker on availability_windows(worker_id);
```

**Rationale.** `worker_profiles.id` is created **only on approval**
(`approve-worker`), directly on top of the newly-created `profiles.id` —
this is why it is a 1:1 extension (`primary key references profiles(id)`)
rather than its own surrogate key: it mirrors `profiles`/`auth.users` and
keeps "does this worker have a public profile" a simple existence check.
`status` (not a boolean) gives suspend/terminate (FR-14) a first-class
state distinct from "not yet published," and the **public view**
(`worker_public_profiles`, §4.2) filters `status = 'published'` so a
suspension removes a worker from discovery immediately without deleting
history. `rating_avg`/`rating_count` are denormalized aggregates
recomputed by a trigger on `reviews` insert/update (state that's cheap to
read on every directory page, expensive to compute per request).
`worker_subcategories` and `worker_service_areas` are many-to-many because
a worker (e.g. a caregiver who is also a nanny) can serve more than one
subcategory and more than one area.

### 4.2 `worker_public_profiles` (view)

```sql
create view worker_public_profiles as
select
  wp.id,
  p.full_name as display_name,
  wp.photo_url,
  wp.bio,
  wp.years_experience,
  wp.rate,
  wp.rate_unit,
  wp.gender,
  wp.rating_avg,
  wp.rating_count,
  p.city_id,
  true as verified   -- always true for rows in this view: only approved workers exist here
from worker_profiles wp
join profiles p on p.id = wp.id
where wp.status = 'published';

grant select on worker_public_profiles to anon, authenticated;
```

**Rationale.** This is the column-whitelist the RLS-philosophy doc
requires (family a): CNIC, phone, exact address, and raw application data
never appear here, satisfying "no patient/PII data in public surfaces."

### 4.2b `worker_public_credentials` (view)

```sql
create view worker_public_credentials as
select
  wp.id            as worker_id,
  c.id             as credential_id,
  c.name           as credential_name,
  c.issuing_body   as issuing_body,
  v.verified_at::date as verified_on   -- date only: recency signal without admin working-hour patterns
from verifications v
join credentials c          on c.id = v.credential_id
join worker_applications wa on wa.id = v.application_id
join worker_profiles wp     on wp.application_id = wa.id
where v.method = 'credential'
  and v.result = 'pass'
  and v.credential_id is not null
  and wp.status = 'published';

grant select on worker_public_credentials to anon, authenticated;
```

**Rationale — the public-safe projection APP-12 reads.** `verifications`
is family c (admin/HR only, *no* end-user policy), so the public profile
cannot read it directly. This view is the same **view-as-boundary** pattern
as `worker_public_profiles` (§4.2): it is a plain view (owned by a
privileged role, **not** `security_invoker`), granted `SELECT` to
`anon`/`authenticated`, exposing a strict column whitelist over filtered
rows — so a client literally cannot select the sensitive columns of
`verifications`. The projection carries **only** `worker_id` + credential
name + issuing body + the date verified; it never exposes the audit `note`,
`verified_by` (the admin's identity), `nadra_reference`, `documents_checked`,
or any CNIC/application linkage. It is safe to open this narrow hole in
family c precisely because the projected columns are a *positive trust
claim the worker wants shown* — the "vetting is visible to clients" value
proposition — not the sensitive vetting internals. The row filter
(`method='credential' and result='pass' and credential_id is not null and
wp.status='published'`) guarantees only a published worker's passed,
catalog-backed credential checks appear, and — like `worker_public_profiles`
— a suspension (`status != 'published'`) removes them from the public
surface **instantly**. One row per dated verification event, so a
re-verification (a fresh append-only `verifications` row for the same
credential) renders naturally as multiple dated events per credential; the
UI groups by `credential_id`. This is the one sanctioned public projection
of a whitelisted family-c subset — flagged to Architecture (owner of the
RLS family taxonomy) so the policy catalog records it.

---

## 5. bookings — temporary/hourly appointments

### 5.1 `appointments`

```sql
create table appointments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references profiles(id),
  worker_id uuid not null references worker_profiles(id),
  subcategory_id uuid not null references subcategories(id),

  -- patient/service snapshot — embedded, not a normalized `patients` table (see rationale)
  patient_name text not null,
  patient_age int,
  patient_gender gender,
  patient_notes text,
  service_address text not null,
  service_city_id uuid not null references cities(id),
  service_area text,

  requested_date date not null,
  requested_window_start time not null,
  requested_window_end time not null,
  accepted_start timestamptz,          -- set by worker on accept
  accepted_end timestamptz,

  status appointment_status not null default 'requested',
  rejection_reason text,
  cancellation_reason text,

  price_agreed numeric(10,2),
  rate_unit rate_unit not null default 'hourly',

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_appointments_client on appointments(client_id);
create index idx_appointments_worker on appointments(worker_id);
create index idx_appointments_status on appointments(status);
create index idx_appointments_worker_status on appointments(worker_id, status);
```

**Status state machine** (`requested → accepted|rejected`,
`accepted → in_progress → completed → rated`, `requested|accepted →
cancelled`) is enforced by a trigger — see `business-layer-design.md` §2
for the full `stateDiagram-v2` and the trigger's allowed-transition table.
No `DELETE` policy exists on this table for any role; cancellation is a
status, preserving the full history (FR-6).

**Rationale — embedded patient snapshot, not a `patients` table.** The
brief flags this as a decide-and-justify point. Decision: **embed the
patient/service details directly on the appointment row** rather than a
normalized, reusable `patients` entity. Reasons:
1. **Data minimization (NFR: privacy).** A `patients` table implies a
   durable, cross-booking patient record the platform did not ask consent
   to retain beyond a single engagement. Snapshotting only what a given
   booking needs, and only for that booking's lifetime, is the smaller
   privacy surface — it matches "minimum collection" in the draft data
   protection standard cited in `feasibility-analysis.md` §4.
2. **No real reuse benefit at MVP scale.** The report's implied reuse case
   ("same patient, repeat booking") is thin: address, condition notes, and
   caregiving needs commonly change between bookings anyway, and the
   client can simply re-enter details (autofill from their *previous*
   appointment is a client-side UX nicety, not a schema requirement).
3. If this changes post-MVP (e.g. a client family manages multiple
   recurring patients), a `patients` table can be introduced with
   `appointments.patient_id` added alongside the existing snapshot columns
   (kept as the immutable "what was true at booking time" record even
   then) — additive, no rework of history.

**Recurring bookings: cut from MVP (P2-8), not pre-seamed.** Confirmed cut
by the Analyst (2026-07-19; recorded as **P2-8** in `requirements.md` §5,
deferred not dropped). MVP `appointments` are single-occurrence. The Analyst
left a nullable self-referential `series_id` seam to this agent's
discretion; the deliberate call is **not** to add it now. A dead column no
writer or reader touches is exactly the speculative seam this schema's
phase-2 stance avoids — when recurrence ships, a `series_id uuid references
appointments(id)` (or a dedicated `appointment_series` parent) is a purely
additive migration with no rework of existing rows, the same additive
pattern as the `patients` note above and the `gateway*`/`recordings`
reservations elsewhere.

### 5.2 `shift_events`

```sql
create table shift_events (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references appointments(id),
  event_type shift_event_type not null,
  lat numeric(9,6),
  lng numeric(9,6),
  recorded_at timestamptz not null default now(),
  recorded_by uuid not null references profiles(id)   -- always the worker, except cancellation events
);

create index idx_shift_events_appointment on shift_events(appointment_id, recorded_at);
```

**Rationale — why `shift_events` is separate from `appointments`, not
columns on it.** An appointment is the *agreement* (who, what, when,
price); a shift is the *execution* of that agreement, and execution is
inherently a timeline, not a single state: "on my way" → "arrived"
(GPS-stamped) → "checked out," each with its own timestamp and optional
coordinates (FR-13, UC-14). Modeling this as an append-only events table
rather than `appointments.arrived_at`/`checked_out_at` columns:
- lets the client dashboard render a genuine **timeline** (multiple GPS
  points if a worker updates "on my way" more than once, or a cancellation
  event mid-shift) instead of a fixed set of fields;
- keeps `appointments` focused on the state machine, while `shift_events`
  is the evidence trail behind the `in_progress`/`completed` transitions
  the trigger reads;
- is the direct, additive foundation for P2-2 (live route tracking): a
  `location_pings` table sits alongside `shift_events` posting
  high-frequency points, while `shift_events` remains the discrete,
  human-meaningful checkpoints — no migration of existing data needed.

RLS: `SELECT` by the appointment's client or worker (or admin);
`INSERT` by the appointment's worker only (their own accepted
appointment), except `cancelled_by_client` inserted by the client. No
`UPDATE`/`DELETE` — a mis-tap is corrected by inserting a new event, not
editing history.

---

## 6. permanent placement & special jobs

### 6.1 `permanent_staff_requests`

```sql
create table permanent_staff_requests (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references profiles(id),
  subcategory_id uuid not null references subcategories(id),
  patient_details text,             -- free text; same minimization stance as §5.1
  preferred_worker_id uuid references worker_profiles(id),
  salary_min numeric(10,2),
  salary_max numeric(10,2),
  start_date date,
  requirements text,
  status permanent_request_status not null default 'submitted',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_permanent_requests_client on permanent_staff_requests(client_id);
create index idx_permanent_requests_status on permanent_staff_requests(status);

create table permanent_staff_candidates (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references permanent_staff_requests(id) on delete cascade,
  worker_id uuid not null references worker_profiles(id),
  proposed_by uuid not null references profiles(id),   -- admin/hr
  proposed_at timestamptz not null default now(),
  client_decision text check (client_decision in ('pending', 'interested', 'declined')) default 'pending',
  decided_at timestamptz,
  unique (request_id, worker_id)
);
```

**Rationale.** UC-08's lifecycle (submitted → under_review → candidates
proposed → interview(s) → placed/closed) needs a join table because
multiple candidates can be proposed per request, and the client's
per-candidate decision drives which candidate proceeds to interview
(§7.1 `interviews.context = 'permanent_request'`, keyed off
`permanent_staff_candidates.id` isn't necessary — the interview links to
`request_id` + `worker_id` directly, see §7).

### 6.2 `special_job_applications`

```sql
create table special_job_applications (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references profiles(id),
  title text not null,
  description text not null,
  service_family service_family,
  budget_range text,
  status special_job_status not null default 'submitted',
  admin_notes text,
  matched_worker_id uuid references worker_profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_special_jobs_status on special_job_applications(status);
```

**Rationale.** UC-09's corrected direction (client posts, admin/workers
respond) keeps this a single client-authored row with an admin-owned
triage lifecycle — no separate applicant-response table is needed at MVP
scale since admin manually matches and records the outcome
(`matched_worker_id`), consistent with "triage is a human process."

---

## 7. interviews & consent

### 7.1 `interviews`

```sql
create table interviews (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references profiles(id),
  worker_id uuid references worker_profiles(id),          -- null while context = hr_applicant pre-account
  application_id uuid references worker_applications(id), -- set when context = hr_applicant
  context interview_context not null default 'standalone',
  permanent_request_id uuid references permanent_staff_requests(id),
  special_job_id uuid references special_job_applications(id),

  requested_slot_start timestamptz,
  scheduled_start timestamptz,
  scheduled_end timestamptz,
  status interview_status not null default 'requested',

  daily_room_name text,
  daily_room_url text,
  meeting_url text,           -- fallback external link if Daily room creation fails (ADR-07)

  recording_requested boolean not null default false,
  recording_url text,          -- nullable; only set post-consent, phase-2-capable in MVP already
  completed_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint chk_interview_context check (
    (context = 'permanent_request' and permanent_request_id is not null) or
    (context = 'special_job' and special_job_id is not null) or
    (context = 'hr_applicant' and application_id is not null) or
    (context = 'standalone')
  )
);

create index idx_interviews_client on interviews(client_id);
create index idx_interviews_worker on interviews(worker_id);
create index idx_interviews_status on interviews(status);
```

**Rationale.** `daily_room_name`/`daily_room_url` are populated by the
`create-interview-room` Edge Function on `status → scheduled` (a DB
webhook, per `supabase-plan.md` §4); `meeting_url` is the documented
fallback field, present from day one rather than added later, so the
"paste an external link" failure path never needs a migration.
`recording_url` and `recording_requested` are nullable/false-by-default
and unused in MVP beyond the consent-gated interview-recording flow that
*is* in scope for MVP interviews (not the phase-2 shift surveillance,
which gets its own `recordings` table, §7.3) — the two are deliberately
not the same table since interview recording (this table) and shift
surveillance (`recordings`, phase-2) have different consent subjects
(2 interview participants vs. worker+client+household) and different
retention rules.

### 7.2 `consents`

```sql
create table consents (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references profiles(id),
  scope consent_scope not null,
  reference_type text,             -- 'interview' | 'shift_session' | null (account-level, e.g. marketing)
  reference_id uuid,                -- interviews.id, future recordings.session_id, etc.
  policy_version text not null,
  granted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_consents_subject on consents(subject_id);
create index idx_consents_reference on consents(reference_type, reference_id);

-- append-only, same immutability pattern as verifications:
create trigger trg_consents_no_update
  before update or delete on consents
  for each row execute function reject_verifications_mutation();
-- (revocation is a *new* row with revoked_at set at insert time referencing
--  the same reference_id, not an update of the original grant row —
--  keeps a full consent history rather than overwriting "did they consent")
```

**Rationale.** PECA-aware recording consent (feasibility §4) requires a
durable, per-participant, per-event record of *who* consented to *what*
and *when* — both interview recording consent (UC-10) and, later, the
phase-2 three-party shift-surveillance consent (P2-1) use this same
table via `reference_type`/`reference_id`, avoiding a bespoke consent
table per feature. Append-only for the same audit reasons as
`verifications`.

### 7.3 `recordings` (phase-2, reserved — no MVP writer)

```sql
create table recordings (
  id uuid primary key default gen_random_uuid(),
  session_type text not null check (session_type in ('interview', 'shift')),
  session_id uuid not null,          -- interviews.id or a future shift_sessions.id
  storage_path text,                 -- private `recordings` bucket, or Daily cloud-recording ref
  consent_ids uuid[] not null,        -- consents.id rows covering all required parties
  retention_expires_at timestamptz not null,   -- default policy: +30 days (feasibility §P2-1)
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
```

**Rationale.** Designed now, unused in MVP (per brief). `consent_ids`
being a required, non-empty array is the schema-level guardrail that a
recording row cannot exist without recorded consent references — the
Edge Function that will create these rows in phase 2 must resolve and
pass them, and a `check (array_length(consent_ids,1) > 0)` constraint
(added at phase-2 build time alongside the writer) closes the loop.

---

## 8. reviews

```sql
create table reviews (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null unique references appointments(id),
  client_id uuid not null references profiles(id),
  worker_id uuid not null references worker_profiles(id),
  rating int not null check (rating between 1 and 5),
  review_text text,
  tags text[] not null default '{}',   -- optional quick-tag chips (APP-19), drawn from a
                                        -- fixed client-side vocabulary (seed-data.md §review tags);
                                        -- text[] not a join table — small closed set, same pattern
                                        -- as notifications.channels, no per-tag rows to manage
  moderation_status review_moderation_status not null default 'visible',
  flagged_by uuid references profiles(id),
  flagged_reason text,
  moderated_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_reviews_worker on reviews(worker_id);
create index idx_reviews_moderation on reviews(moderation_status);

-- trigger: after insert/update of rating, recompute worker_profiles.rating_avg/count
-- (only counts moderation_status = 'visible' rows)
```

**Rationale.** `appointment_id unique` enforces "one review per completed
appointment" (UC-11) at the schema level, and appointment-scoping (rather
than a bare worker rating) means every review is traceable to a specific
service — the basis for flag/moderate (workers flag abusive reviews,
FR-10). `moderation_status` defaults to `visible` (reviews are live
immediately; moderation is exception-handling by admin, not a
pre-publish queue) matching "admin can hide," not "admin must approve."

**Family a (public read).** The public-facing review surface is
`moderation_status = 'visible'` reviews joined to the worker's published
profile — same view-filtering pattern as `worker_public_profiles`.

---

## 9. payments & commission

### 9.1 `payments`

```sql
create table payments (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid references appointments(id),
  permanent_request_id uuid references permanent_staff_requests(id),  -- placement fee, alternative scope
  amount numeric(10,2) not null,
  method payment_method not null,
  status payment_status not null default 'pending',
  proof_storage_path text,           -- payment-proofs bucket, nullable
  marked_paid_by uuid not null references profiles(id),   -- worker (appointment) or admin (placement)
  confirmed_by uuid references profiles(id),               -- client, on confirmation
  confirmed_at timestamptz,
  dispute_reason text,

  gateway text,                      -- phase-2, nullable: 'safepay' | 'payfast'
  gateway_ref text,                  -- phase-2, nullable
  gateway_status text,               -- phase-2, nullable

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint chk_payment_scope check (
    (appointment_id is not null and permanent_request_id is null) or
    (appointment_id is null and permanent_request_id is not null)
  )
);

create index idx_payments_appointment on payments(appointment_id);
create index idx_payments_status on payments(status);
```

**Rationale.** "Recorded, not gateway-processed" (feasibility §5, FR-12):
`amount`/`method`/`status` capture a cash-or-transfer transaction that
happened off-platform; `gateway*` columns exist now, nullable, so phase-2
(P2-3) checkout writes into the *same* table via a new
`payment-webhook` function rather than a schema migration
(system-architecture.md §8). Either an appointment or a placement request
is paid — never both — enforced by `chk_payment_scope`.

### 9.1b `disputes`

```sql
create table disputes (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references appointments(id),
  payment_id uuid references payments(id),        -- set when the dispute is about a payment
  raised_by uuid not null references profiles(id), -- client or worker on that appointment
  reason_type dispute_reason_type not null,
  description text not null,
  status dispute_status not null default 'open',
  assigned_admin uuid references profiles(id),      -- admin/hr who owns the case
  resolution_note text,                              -- outcome text (APP-27 resolution form)
  resolved_by uuid references profiles(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_disputes_status on disputes(status);
create index idx_disputes_appointment on disputes(appointment_id);
```

**Rationale — a first-class case record, not just a payment flag.**
`payments.status = 'disputed'` + `payments.dispute_reason` records that
*a payment is contested*, but APP-18's `Dispute` action and APP-27's
`Intervene → resolution form` need more than a flag: an admin queue of
open cases, who is **assigned**, the **outcome**, and a **resolution note**
— and disputes aren't always about money (service quality, no-show, safety
are legitimate reasons with no payment row). `admin_actions` logs the *act*
of resolving (immutable audit) but is a generic append-only log, not a
queryable, mutable case entity — so the resolution form previously wrote
nowhere specific. `disputes` is that home: the payment flag stays as the
money-side signal, `payment_id` links the two when the case *is* about a
payment, and the append-only `admin_actions` row is still written when an
admin resolves one (via the `emit_admin_action` pattern §11.1 or the
intervene function). This keeps history immutable while giving admins a
working queue. Deliberately lightweight (no messaging thread, no
attachments in MVP — a dispute that needs evidence uploads is a phase-2
extension via the existing `payment-proofs`/storage pattern).

**RLS.** Family b + admin: the raising party (client or worker on that
appointment) may `INSERT` and `SELECT` their own disputes; admin/hr have
full `SELECT`/`UPDATE` (assignment, status, resolution). No `DELETE`
(resolved/rejected are terminal statuses, preserving the record).

### 9.2 `commission_rates`

```sql
create table commission_rates (
  id uuid primary key default gen_random_uuid(),
  service_family service_family not null,
  rate_type text not null check (rate_type in ('hourly_booking', 'placement_fee')),
  percentage numeric(5,2) not null,     -- e.g. 17.50 for 17.5%
  effective_from timestamptz not null default now(),
  effective_to timestamptz,
  created_by uuid not null references profiles(id),
  created_at timestamptz not null default now()
);
```

### 9.3 `commission_ledger`

```sql
create table commission_ledger (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments(id),
  worker_id uuid not null references worker_profiles(id),
  commission_rate_id uuid not null references commission_rates(id),
  gross_amount numeric(10,2) not null,
  commission_amount numeric(10,2) not null,
  net_to_worker numeric(10,2) not null,
  invoiced boolean not null default false,     -- step 1: admin has billed the worker for commission
  invoiced_at timestamptz,
  collected boolean not null default false,    -- step 2: commission actually received from worker
  collected_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_ledger_worker on commission_ledger(worker_id);
create index idx_ledger_payment on commission_ledger(payment_id, invoiced);
create index idx_ledger_collection on commission_ledger(collected, invoiced_at);

-- Accounting facts (amounts, links) are immutable; only the collection-workflow
-- flags may change. Written by commission-calc (service role); invoiced/collected
-- flipped by admin PostgREST updates (business-layer-design.md §5).
create function guard_ledger_columns() returns trigger as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'commission_ledger rows cannot be deleted';
  end if;
  if new.payment_id          is distinct from old.payment_id
     or new.worker_id        is distinct from old.worker_id
     or new.commission_rate_id is distinct from old.commission_rate_id
     or new.gross_amount     is distinct from old.gross_amount
     or new.commission_amount is distinct from old.commission_amount
     or new.net_to_worker    is distinct from old.net_to_worker
     or new.created_at       is distinct from old.created_at then
    raise exception 'commission_ledger accounting columns are immutable; corrections are reversal rows, not edits';
  end if;
  return new;
end;
$$ language plpgsql;

create trigger trg_ledger_guard
  before update or delete on commission_ledger
  for each row execute function guard_ledger_columns();
```

**Rationale — append-only *amounts*, mutable *collection state*.** A
commission ledger is an accounting record; correcting a mistaken amount
with a mutable `UPDATE` destroys the audit trail auditors and the owner's
read-only analytics (FR-15, owner NFR) depend on. So the money columns
(`gross_amount`, `commission_amount`, `net_to_worker`) and their links are
immutable — corrections are **reversal rows** (negative `commission_amount`
referencing the same `payment_id`), the standard ledger pattern. But the
*collection workflow* is genuinely stateful: a row is posted, later
`invoiced`, later `collected` (APP-28's Invoiced / Paid / Overdue chip,
`Mark invoiced` / `Mark collected` actions). A blanket "reject all UPDATE"
trigger (the earlier draft) contradicted business-layer-design.md §5's
admin-invoicing update, so the guard is **column-scoped**: it rejects any
change to accounting columns while permitting `invoiced`/`invoiced_at`/
`collected`/`collected_at` flips. **"Overdue" is derived, not stored** —
a ledger row is overdue when `invoiced = true and collected = false and
invoiced_at < now() - <net terms>` (e.g. 14 days); the admin ledger view
computes it, so no third boolean is needed.

---

## 10. notifications

```sql
create table notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references profiles(id),
  type text not null,                 -- e.g. 'appointment_requested', 'application_approved', ...
  title text not null,
  body text not null,
  reference_type text,                -- 'appointment' | 'interview' | 'permanent_request' | ...
  reference_id uuid,
  channels notification_channel[] not null default '{in_app}',
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_notifications_recipient on notifications(recipient_id, read_at);
```

**Rationale.** One row = one logical event delivered across one or more
channels (`channels` array records which were actually attempted, e.g.
`{in_app, sms}` for booking-critical alerts vs. `{in_app, email}` for
lower-urgency ones — FR-11). Only ever written by the `notify` Edge
Function (service role); end users only ever `SELECT` their own rows and
`UPDATE(read_at)`.

---

## 11. audit log

```sql
create table admin_actions (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references profiles(id),
  action text not null,               -- 'approve_worker' | 'reject_application' | 'suspend_worker' |
                                       -- 'hide_review' | 'terminate_worker' | 'create_category' | ...
  target_type text not null,          -- 'worker_application' | 'worker_profile' | 'review' | ...
  target_id uuid not null,
  reason text,
  metadata jsonb,
  created_at timestamptz not null default now()
);

create index idx_admin_actions_actor on admin_actions(actor_id);
create index idx_admin_actions_target on admin_actions(target_type, target_id);

create trigger trg_admin_actions_no_update
  before update or delete on admin_actions
  for each row execute function reject_verifications_mutation();
```

**Rationale — why `admin_actions` is append-only and generic.** Every
privileged, cross-principal mutation (approve/reject a worker, suspend or
terminate an account, hide a review, change a commission rate) is a
governance-relevant event regardless of which table it touched. A single
generic, append-only log (rather than a bespoke history table per
mutable entity) keeps "what did an admin do and why" answerable with one
query and matches the trust/auditability NFR without multiplying schema
surface. Every Edge Function that performs a privileged mutation writes
exactly one row here (`system-architecture.md` §4, `supabase-plan.md`
§4 "every function writes an audit_log row for privileged mutations").

### 11.1 audit-emitting triggers for *direct* admin writes

Not every privileged admin mutation goes through an Edge Function. Three
admin actions are plain PostgREST writes under an admin RLS policy —
**review moderation** (`reviews.moderation_status` → `flagged`/`hidden`/
`visible`), **category/subcategory CRUD**, and **commission_rate changes**.
Left as bare updates these would satisfy the RLS-vs-Edge-Function split
(admin-only, no secret, no cross-principal auth, no fan-out) **but violate
the audit invariant** ("every privileged admin mutation writes an
`admin_actions` row"). Rather than promote each to an Edge Function purely
to get an audit row, an `AFTER` trigger emits the row automatically:

```sql
create function emit_admin_action() returns trigger as $$
declare v_action text; v_target uuid;
begin
  v_action := tg_argv[0];                    -- e.g. 'moderate_review', 'create_category'
  v_target := coalesce(new.id, old.id);
  insert into admin_actions(actor_id, action, target_type, target_id, metadata)
  values (auth.uid(), v_action, tg_argv[1], v_target,
          jsonb_build_object('op', tg_op));
  return coalesce(new, old);
end;
$$ language plpgsql security definer;

-- review moderation: only fire when the moderation column actually changes
create trigger trg_reviews_audit
  after update of moderation_status on reviews
  for each row when (new.moderation_status is distinct from old.moderation_status)
  execute function emit_admin_action('moderate_review', 'review');

create trigger trg_categories_audit
  after insert or update or delete on categories
  for each row execute function emit_admin_action('crud_category', 'category');

create trigger trg_subcategories_audit
  after insert or update or delete on subcategories
  for each row execute function emit_admin_action('crud_subcategory', 'subcategory');

create trigger trg_commission_rates_audit
  after insert or update on commission_rates
  for each row execute function emit_admin_action('change_commission_rate', 'commission_rate');

-- dispute resolution by an admin is a privileged action → audit it
create trigger trg_disputes_audit
  after update of status on disputes
  for each row when (new.status is distinct from old.status
                     and new.status in ('resolved','rejected'))
  execute function emit_admin_action('resolve_dispute', 'dispute');
```

**Rationale.** Keeps low-stakes admin CRUD as simple direct writes (no
function boilerplate) while making the audit trail *unbypassable* — the row
is written by the database, not by a convention a caller might forget.
Suspend/terminate and staff-account creation are **not** in this list: those
are cross-principal, secret-bearing, notify-fanning operations that remain
Edge Functions (`interface-design.md` §1.13–§1.15), where the `admin_actions`
write is one step of the function's transaction. The append-only guard on
`admin_actions` (above) still applies — these triggers only ever `INSERT`.

---

## 12. storage buckets (cross-reference)

Bucket layout and access rules are owned by `supabase-plan.md` §3; restated
here only for schema traceability — every `storage_path`/`*_url` column
above maps to one of these buckets:

| bucket | visibility | referenced by |
|---|---|---|
| `application-docs` | private | `application_documents.storage_path` |
| `profile-photos` | public | `worker_profiles.photo_url`, `profiles.avatar_url` |
| `payment-proofs` | private | `payments.proof_storage_path` |
| `recordings` (phase-2) | private | `recordings.storage_path` |

---

## 13. RLS policy summary by table family

Mirrors `supabase-plan.md` §2's four families; mapped to the tables above.

| family | tables | select | insert | update | delete |
|---|---|---|---|---|---|
| a — public catalog | `categories`, `subcategories`, `cities`, `city_areas`, `credentials`, `worker_public_profiles` (view), `worker_public_credentials` (view), `reviews` (visible) | anon + authenticated | admin only | admin only | none² |
| b — party-scoped transactional | `appointments`, `permanent_staff_requests`, `permanent_staff_candidates`, `special_job_applications`, `interviews`, `payments`, `shift_events`, `reviews` (authoring), `notifications`, `worker_profiles` (source row), `worker_subcategories`, `worker_service_areas`, `availability_windows`, `consents`, `client_addresses`, `disputes` | named participants (`client_id`/`worker_id` = `auth.uid()` via profile) + admin/hr override | initiating party only | participant, column-scoped; admin override | none (status transitions only)¹ |
| c — sensitive vetting | `worker_applications`, `application_documents`, `verifications`, `admin_actions`, `consents` (subject read only, no write) | admin/hr only (end users: no policy → no access) | service-role functions only (`submit-worker-application`, verification-recording admin flow) | admin: application status fields only; `verifications`/`admin_actions`: none (insert-only) | none |
| d — money & oversight | `commission_rates`, `commission_ledger` | admin: full; worker: own ledger rows (`SELECT` only); owner: read-only | service-role (`commission-calc`) / admin (`commission_rates`) | admin: `commission_rates` (audited) and `commission_ledger` **invoiced/collected flags only** (guard trigger blocks amount edits) | none |

¹ `client_addresses` is the one family-b table that permits `DELETE`
(a client removing an address from their own book — see §1.2); every other
family-b table forbids delete and uses status transitions.

² Family-a catalogs that other tables' rows point at (`credentials`,
`cities`, `city_areas`, `categories`/`subcategories`) are **retired via
`is_active = false`, never deleted** — a deleted catalog row would dangle
the FKs in `verifications`/`worker_service_areas`/`appointments` and rewrite
what a past verification/booking recorded.

---

## 14. data dictionary (per-entity summary)

| table | purpose | key relationships |
|---|---|---|
| `profiles` | 1:1 extension of `auth.users`; role + contact | referenced by nearly every table as actor |
| `client_addresses` | client's reusable saved-address book | → `profiles` (owner), `cities` |
| `worker_applications` | pre-account intake | → `application_documents`, `verifications`, `worker_application_subcategories` |
| `application_documents` | uploaded file metadata | → `worker_applications` |
| `verifications` | append-only vetting audit trail | → `worker_applications` |
| `cities` | launch-city catalog | referenced by `profiles`, `worker_applications`, `appointments`, `worker_service_areas`, `client_addresses` |
| `city_areas` | canonical neighborhood list per city (dropdown source) | → `cities` |
| `categories` / `subcategories` | service taxonomy | → `worker_subcategories`, `appointments.subcategory_id` |
| `credentials` | catalog of recognized certificates + issuing bodies (public trust vocabulary) | ← `verifications.credential_id`; surfaced by `worker_public_credentials` view |
| `worker_profiles` | published worker public data | 1:1 `profiles`; → `worker_subcategories`, `worker_service_areas`, `availability_windows` |
| `appointments` | temporary/hourly booking + state machine | → `shift_events`, `reviews`, `payments`, `interviews` (context) |
| `shift_events` | execution timeline of an accepted appointment | → `appointments` |
| `permanent_staff_requests` | permanent placement lifecycle | → `permanent_staff_candidates`, `interviews`, `payments` |
| `permanent_staff_candidates` | admin-proposed candidates per request | → `permanent_staff_requests`, `worker_profiles` |
| `special_job_applications` | client-posted custom job, admin-triaged | → `worker_profiles` (matched) |
| `interviews` | Daily.co-backed video interview record | → `appointments`/`permanent_staff_requests`/`special_job_applications`/`worker_applications` (context) |
| `consents` | append-only per-subject consent ledger | → `interviews`, future `recordings` |
| `recordings` | phase-2 recording metadata (reserved) | → `interviews`/future shift sessions, `consents` |
| `reviews` | appointment-scoped rating + moderation | → `appointments`, `worker_profiles` |
| `payments` | recorded payment (cash/transfer/gateway-ready) | → `appointments`/`permanent_staff_requests`, `commission_ledger` |
| `disputes` | booking/payment dispute case + admin resolution | → `appointments`, `payments`, `profiles` |
| `commission_rates` | versioned commission percentages | → `commission_ledger` |
| `commission_ledger` | append-only commission accounting | → `payments`, `worker_profiles` |
| `notifications` | per-recipient delivered events | → any entity via `reference_type`/`reference_id` |
| `admin_actions` | append-only generic privileged-action audit log | → any entity via `target_type`/`target_id` |

**Table count: 30.** A full enumeration of §1–§11 (correcting the earlier
"25", which under-counted join tables and the reserved `recordings` table):

- §1 identity: `profiles`, `client_addresses` — 2
- §2 vetting: `worker_applications`, `worker_application_subcategories`,
  `application_documents`, `verifications` — 4
- §3 catalog: `cities`, `city_areas`, `categories`, `subcategories`,
  `credentials` — 5
- §4 worker profile: `worker_profiles`, `worker_subcategories`,
  `worker_service_areas`, `availability_windows` — 4 (+ `worker_public_profiles`
  and `worker_public_credentials` **views**, not counted)
- §5 bookings: `appointments`, `shift_events` — 2
- §6 placement/special: `permanent_staff_requests`, `permanent_staff_candidates`,
  `special_job_applications` — 3
- §7 interviews/consent: `interviews`, `consents`, `recordings` — 3
- §8 reviews: `reviews` — 1
- §9 money: `payments`, `disputes`, `commission_rates`, `commission_ledger` — 4
- §10 notifications: `notifications` — 1
- §11 audit: `admin_actions` — 1

**Total: 30 base tables + 2 views.** (26 in the original schema — the earlier
"25" was an off-by-one under-count — plus 3 added the prior pass
[`client_addresses`, `city_areas`, `disputes`], plus 1 this pass
[`credentials`] and the `worker_public_credentials` view. Architecture's
`rls-policy-catalog.md` needs the requote from "29 base + 1 view" to
**30 base + 2 views** — filed to Architecture inbox.)
