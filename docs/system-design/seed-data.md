# seed data — mehfooz ghar

The reference/lookup data the system needs on day one, before any real
user exists. Loaded from **`supabase/seed.sql`** by `supabase db reset`
(local + CI + staging, per `environments-and-operations.md` §2 and
`migrations-plan.md`). Everything here is written as **idempotent upserts**
(`on conflict … do nothing`) so a reset or re-run never duplicates rows.

Two kinds of "seed" appear below:
1. **Database seed rows** — real rows in `cities`, `city_areas`,
   `categories`, `subcategories`, `commission_rates`. These go in
   `seed.sql`.
2. **App-layer reference constants** — small closed vocabularies that back
   dropdowns/chips but are *not* DB tables (review tags, cancel/reject
   reasons, document types). Documented here as the single source so the
   frontend and any validation agree; noted explicitly as **not** seed rows.

---

## 1. cities

Launch scope is Lahore-first (requirements §1: "Lahore first, then Karachi
and Islamabad/Rawalpindi"). Only `is_launched = true` cities may be chosen
in signup and worker application (`submit-worker-application` asserts it,
`interface-design.md` §1.1).

| name | is_launched | note |
|---|---|---|
| Lahore | **true** | MVP launch city |
| Karachi | false | shown disabled ("Coming soon") in APP-6/APP-8 |
| Islamabad | false | phase-2 expansion |
| Rawalpindi | false | phase-2 expansion (paired with Islamabad per requirements) |

```sql
insert into cities (name, is_launched) values
  ('Lahore', true), ('Karachi', false), ('Islamabad', false), ('Rawalpindi', false)
on conflict (name) do nothing;
```

---

## 2. city_areas (Lahore)

Canonical neighborhood list backing every area dropdown (signup, worker
application, directory filter, profile editor — `database-schema.md` §3.1b).
Only Lahore is seeded at launch; other cities get their area lists when they
launch. `display_order` groups the well-known residential/commercial areas
first. **CONFIRMED as-is** (Analyst, 2026-07-19, inbox reply): all 17 areas
are verified real Lahore areas and approved as the launch area *vocabulary*.
The pilot *service zone* is deliberately narrower (DHA / Gulberg / Cantt /
Model Town / Bahria core) but that is a GTM/ops targeting call recorded in
`go-to-market.md` §1a — it does **not** trim this dropdown. New areas are
additive rows, no schema or reseed change.

| city | area | display_order |
|---|---|---|
| Lahore | Gulberg | 10 |
| Lahore | DHA (Defence) | 20 |
| Lahore | Model Town | 30 |
| Lahore | Johar Town | 40 |
| Lahore | Faisal Town | 50 |
| Lahore | Garden Town | 60 |
| Lahore | Allama Iqbal Town | 70 |
| Lahore | Wapda Town | 80 |
| Lahore | Bahria Town | 90 |
| Lahore | Cantt | 100 |
| Lahore | Township | 110 |
| Lahore | Samanabad | 120 |
| Lahore | Shadman | 130 |
| Lahore | Muslim Town | 140 |
| Lahore | Valencia | 150 |
| Lahore | Askari | 160 |
| Lahore | Walled City (Androon Shehr) | 170 |

```sql
insert into city_areas (city_id, name, display_order)
select c.id, a.name, a.display_order
from cities c
join (values
  ('Gulberg',10),('DHA (Defence)',20),('Model Town',30),('Johar Town',40),
  ('Faisal Town',50),('Garden Town',60),('Allama Iqbal Town',70),('Wapda Town',80),
  ('Bahria Town',90),('Cantt',100),('Township',110),('Samanabad',120),
  ('Shadman',130),('Muslim Town',140),('Valencia',150),('Askari',160),
  ('Walled City (Androon Shehr)',170)
) as a(name, display_order) on true
where c.name = 'Lahore'
on conflict (city_id, name) do nothing;
```

---

## 3. categories → subcategories taxonomy

Two families (requirements §1, UC-04 corrected to two top-level families).
`family` is the `service_family` enum; `slug` is the URL/SEO key (FR-4).
`display_order` sets directory ordering.

### 3.1 categories

| slug | name | family | display_order |
|---|---|---|---|
| healthcare | Healthcare | healthcare | 10 |
| domestic-office | Home & Office Staff | domestic_office | 20 |

### 3.2 subcategories — Healthcare

Full list per requirements §1 (this is the source of truth; it includes
**nursing aid** and **ICU technician**, which the shorter brief list
omitted — kept, since requirements wins).

| slug | name | display_order |
|---|---|---|
| icu-nurse | ICU nurse | 10 |
| staff-nurse | Staff nurse | 20 |
| nursing-attendant | Nursing attendant | 30 |
| nursing-aid | Nursing aid | 40 |
| icu-technician | ICU technician | 50 |
| physiotherapist | Physiotherapist | 60 |
| speech-therapist | Speech therapist | 70 |
| midwife | Midwife | 80 |
| pediatric-nurse | Pediatric nurse | 90 |
| caregiver | Caregiver | 100 |
| babysitter-nanny | Babysitter / Nanny | 110 |

### 3.3 subcategories — Home & Office Staff

| slug | name | display_order |
|---|---|---|
| housekeeper | Housekeeper | 10 |
| house-maid | House-maid | 20 |
| office-assistant | Office assistant | 30 |
| governess | Governess | 40 |
| mothers-helper | Mother's helper | 50 |

```sql
-- categories
insert into categories (slug, name, family, display_order) values
  ('healthcare', 'Healthcare', 'healthcare', 10),
  ('domestic-office', 'Home & Office Staff', 'domestic_office', 20)
on conflict (slug) do nothing;

-- healthcare subcategories
insert into subcategories (category_id, slug, name, display_order)
select c.id, s.slug, s.name, s.display_order
from categories c
join (values
  ('icu-nurse','ICU nurse',10),('staff-nurse','Staff nurse',20),
  ('nursing-attendant','Nursing attendant',30),('nursing-aid','Nursing aid',40),
  ('icu-technician','ICU technician',50),('physiotherapist','Physiotherapist',60),
  ('speech-therapist','Speech therapist',70),('midwife','Midwife',80),
  ('pediatric-nurse','Pediatric nurse',90),('caregiver','Caregiver',100),
  ('babysitter-nanny','Babysitter / Nanny',110)
) as s(slug, name, display_order) on true
where c.slug = 'healthcare'
on conflict (slug) do nothing;

-- home & office subcategories
insert into subcategories (category_id, slug, name, display_order)
select c.id, s.slug, s.name, s.display_order
from categories c
join (values
  ('housekeeper','Housekeeper',10),('house-maid','House-maid',20),
  ('office-assistant','Office assistant',30),('governess','Governess',40),
  ('mothers-helper','Mother''s helper',50)
) as s(slug, name, display_order) on true
where c.slug = 'domestic-office'
on conflict (slug) do nothing;
```

---

## 3b. credentials

The recognized-certificate catalog (`database-schema.md` §3.3) the admin
verification recorder (APP-25) picks from when logging a `credential`-method
check, and the source of the public trust lines on the worker profile
(APP-12, via the `worker_public_credentials` view §4.2b). Family a — public
read, admin write. `service_family` filters the recorder's dropdown; `null`
would mean cross-family. New credentials are additive admin rows (or seed
edits), never a schema change.

> **Starter set — confirm/extend with the clinical/ops team.** Which
> certificates count as recognized (and their exact issuing-body names, shown
> publicly) is a domain/ops call, parallel to the commission-rate and
> city-area confirmations. The set below is a representative, verifiable
> launch list for healthcare (the family where credential checks are a hard
> approval gate, `business-layer-design.md` §3); the domestic/office family
> has no credential gate at MVP, so none are seeded for it. **Filed to the
> Analyst inbox to confirm/extend.**

| name | issuing_body | service_family | display_order |
|---|---|---|---|
| Registered Nurse (PNC) | Pakistan Nursing Council | healthcare | 10 |
| Nursing Attendant Certificate | Punjab Nurses Examination Board | healthcare | 20 |
| Midwife Registration | Pakistan Nursing Council | healthcare | 30 |
| Lady Health Visitor (LHV) Certificate | Punjab Medical Faculty | healthcare | 40 |
| Diploma in Physiotherapy | Punjab Medical Faculty | healthcare | 50 |

```sql
insert into credentials (name, issuing_body, service_family, display_order) values
  ('Registered Nurse (PNC)', 'Pakistan Nursing Council', 'healthcare', 10),
  ('Nursing Attendant Certificate', 'Punjab Nurses Examination Board', 'healthcare', 20),
  ('Midwife Registration', 'Pakistan Nursing Council', 'healthcare', 30),
  ('Lady Health Visitor (LHV) Certificate', 'Punjab Medical Faculty', 'healthcare', 40),
  ('Diploma in Physiotherapy', 'Punjab Medical Faculty', 'healthcare', 50)
on conflict (name, issuing_body) do nothing;
```

---

## 4. commission_rates

One open rate per `(service_family, rate_type)` at launch — the partial
unique index (`business-layer-design.md` §5) forbids two simultaneously-open
rows. `effective_to = null` means "currently in force." **Rates below are the
CONFIRMED LAUNCH RATES** (Analyst, 2026-07-19, inbox reply; matches the
"CONFIRMED LAUNCH RATES" callout in `pricing-and-unit-economics.md` §2):
**17.5% hourly_booking** and **50.00% placement_fee**, applied to *both*
service families. Both families launch at the same rate — the "trim domestic
to 15%" idea is a post-pilot, data-driven change (a new `commission_rates`
row with a later `effective_from`, closing the old one), **not** a launch
divergence, so there is no per-family split at seed time.

| service_family | rate_type | percentage | effective_to | note |
|---|---|---|---|---|
| healthcare | hourly_booking | 17.50 | null | confirmed launch rate |
| domestic_office | hourly_booking | 17.50 | null | confirmed launch rate (same as healthcare) |
| healthcare | placement_fee | 50.00 | null | confirmed (% of first-month salary) |
| domestic_office | placement_fee | 50.00 | null | confirmed (same as healthcare) |

```sql
-- created_by must reference a seeded admin/owner profile id; in seed.sql
-- this is the bootstrap owner (see §7). Shown with a placeholder lookup.
insert into commission_rates (service_family, rate_type, percentage, created_by)
select v.family::service_family, v.rate_type, v.pct, o.id
from (values
  ('healthcare','hourly_booking',17.50),
  ('domestic_office','hourly_booking',17.50),
  ('healthcare','placement_fee',50.00),
  ('domestic_office','placement_fee',50.00)
) as v(family, rate_type, pct)
join profiles o on o.role = 'owner'          -- bootstrap owner, §7
on conflict do nothing;
```

---

## 5. app-layer reference constants (NOT database rows)

These are small, fixed vocabularies rendered as chips/dropdowns. They live
as frontend constants (and, where validated server-side, mirrored in the
relevant Edge Function), **not** as seed tables — the sets are closed,
change only with a deploy, and don't need per-row admin management. Listed
here so every agent uses the same canonical strings.

### 5.1 review tag chips (`reviews.tags text[]`, APP-19)

Stored as a `text[]` on `reviews`; the picker offers exactly this set:

| tag key | label |
|---|---|
| punctual | Punctual |
| gentle_with_patient | Gentle with patient |
| professional | Professional |
| great_communication | Great communication |

> If this set needs to grow often or become admin-editable, promote to a
> `review_tags` lookup + join table later (additive, no rework of stored
> `text[]` values). Not needed at MVP — a closed set of four.

### 5.2 appointment reject / cancel reasons

Backs the "optional reason select" on worker reject (APP-20) and the client
cancel/dispute flows (APP-18). The free-text columns
(`appointments.rejection_reason` / `cancellation_reason`) store the chosen
label (or a custom string when "Other" is picked) — so these are UI
constants, not a lookup table (kept deliberately flexible; see
`database-schema.md` §5.1 stance on free-text over-normalization).

**Worker reject reasons:** Not available at that time · Outside my service
area · Rate too low · Patient needs are beyond my scope · Other

**Client cancel reasons:** My plans changed · Found another option · Booked
by mistake · Worker unresponsive · Other

### 5.3 dispute reason types (`dispute_reason_type` enum)

These *are* an enum (`database-schema.md` §0), not free text, because they
drive the admin dispute queue's filtering: `payment`, `service_quality`,
`no_show`, `safety`, `other`.

### 5.4 application document types

Fixed by the `application_documents.doc_type` CHECK constraint
(`database-schema.md` §2.2): `cnic_front`, `cnic_back`, `selfie`,
`certificate`, `reference_letter`. The APP-8 uploader renders exactly these.

### 5.5 notification event types (`notifications.type`)

Free-text `type` on `notifications`, but drawn from the fixed matrix in
`business-layer-design.md` §4 — e.g. `application_received`,
`application_approved`, `application_rejected`, `appointment_requested`,
`appointment_accepted`, `appointment_rejected`, `appointment_cancelled`,
`shift_status_change`, `interview_requested`, `interview_scheduled`,
`review_received`, `review_flagged`, `permanent_request_status`,
`candidates_proposed`, `special_job_matched`, `payment_marked`,
`payment_confirmed`, `payment_disputed`, `worker_suspended`. The `notify`
function is the only writer, so this list lives in its code, not a table.

---

## 6. enum seed note

Postgres `ENUM` types (§0 of the schema) are **types, not rows** — they
need no seeding; they exist the moment the `enums` migration (group 01)
runs. Growing one post-launch is an `ALTER TYPE … ADD VALUE` migration, not
a seed edit. This section exists only to make explicit that "seed the
enums" is a no-op — the values are in the type definition.

---

## 7. bootstrap accounts (admin / owner)

`supabase-plan.md` §1: the **first admin/owner account is seeded at project
setup**, and it bootstraps all later staff creation (`create-staff-account`,
`interface-design.md` §1.13). Two important boundaries:

- The bootstrap owner/admin needs an `auth.users` row **with a password/
  invite**, which `seed.sql` cannot safely create (no plaintext credentials
  in a committed file). So in **production** this is a one-time secured step:
  create the `auth.users` row via the Supabase dashboard or a secured
  setup script, then set `profiles.role = 'owner'`/`'admin'`. It is **not**
  in the committed `seed.sql`.
- `commission_rates.created_by` (§4) references that owner's `profiles.id`;
  the seed's `join profiles o on o.role = 'owner'` therefore assumes the
  bootstrap owner already exists. In **local/CI/staging**, the synthetic
  seed script (`environments-and-operations.md` §2 — "fake applicants/
  clients/bookings") creates a disposable owner first so `seed.sql`'s
  commission-rate insert resolves; production runs the commission-rate seed
  only after the real owner is provisioned.

Synthetic transactional data (fake clients, workers, appointments) for
local/staging is generated by the **separate seed script**, never mixed into
this reference `seed.sql` and **never** loaded into production.

---

## load order (recap from migrations-plan.md)

`seed.sql` runs after all reference tables and `commission_rates` exist
(migration groups 02 + 10). Order within the file:
`cities → city_areas → categories → subcategories → credentials → commission_rates`
(FK-respecting: areas need cities, subcategories need categories,
commission_rates need the bootstrap owner; `credentials` has no FK to other
seed rows — only the `service_family` enum — so its position is free, placed
here with the other family-a catalogs). Each block is
`on conflict … do nothing`, so a `supabase db reset` is fully repeatable.
