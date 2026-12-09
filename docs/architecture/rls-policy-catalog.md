# RLS policy catalog — mehfooz ghar

A per-table Row Level Security policy matrix: **table × role × operation →
allow/deny + the `USING`/`WITH CHECK` predicate in words**. This is the
operational expansion of `supabase-plan.md` §2's four families and the summary
grid in `database-schema.md` §13. It is cross-checked against **every table**
in `database-schema.md`; the mapping lives in migration
`0012_rls_policies.sql`.

Baseline (ADR-06, schema §conventions): **RLS enabled on every table, default
deny.** A blank cell / "deny" means *no policy grants it* — access simply does
not exist. Public access is an explicit grant, never an absence of policy.

Roles: `anon` (no session), `client`, `worker`, `admin`, `hr`, `owner`.
`admin` and `hr` share the MVP permission surface (distinct claim values so
phase-2 can split without migration — `system-architecture.md` §3). Predicate
shorthand:
- **self** = `auth.uid()` equals the row's owning profile id.
- **role claim** = `auth.jwt() ->> 'user_role'` (minted by the auth hook; never client-supplied).
- **owns_client / owns_worker** = the row's `client_id`/`worker_id` resolves to `auth.uid()` (worker via the `worker_profiles.id = profiles.id = auth.uid()` chain).
- **admin/hr** = role claim in (`admin`,`hr`).
- State-machine transitions are *additionally* constrained by triggers (schema §5.1, `business-layer-design.md` §2); RLS gates *who* can touch the row, the trigger gates *which transition* is legal. Both must pass.

Legend: ✅ allow (with predicate) · ❌ deny (no policy) · — n/a.

---

## family a — public catalog (anon read, admin write)

### `cities`, `city_areas`, `categories`, `subcategories`

| role | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| anon | ✅ all rows | ❌ | ❌ | ❌ |
| client / worker / owner | ✅ all rows | ❌ | ❌ | ❌ |
| admin / hr | ✅ all | ✅ WITH CHECK admin/hr | ✅ USING admin/hr | ❌ (catalog is retired via a flag, not deleted — e.g. `cities.is_launched`, `city_areas.is_active`) |

Predicate: SELECT `USING (true)` granted to `anon, authenticated`. Writes
`USING (admin/hr)`. No DELETE — de-listing is a status/flag change to preserve
referential history (FR-14). Direct PostgREST for admin writes (no secret →
no Edge Function, interface-design.md §2). `city_areas` (schema §3.1b) is the
canonical neighborhood dropdown source (Lahore areas at launch) and shares the
exact access class of `cities`/`categories`: anyone reads it, only admin/hr
edits it, and an area is de-listed via `is_active`, never deleted, so
free-text `*_area` history on transactional rows stays valid.

### `worker_public_profiles` (VIEW, not a base table)

| role | SELECT |
|---|---|
| anon, authenticated | ✅ `grant select`; the view body filters `status='published'` |

The view is the column whitelist (schema §4.2): display name, photo, bio,
experience, rate, rating, city — **never** CNIC, phone, address, application
data. Suspension (`status != 'published'`) drops a worker from the view
instantly (ADR-03 freshness). Base tables underneath are not anon-readable.

### `reviews` — public read facet

Public review read is the same view-filter pattern: `moderation_status='visible'`
rows joined to a published worker are anon-readable. Authoring/moderation of
`reviews` is family b (below).

---

## family b — party-scoped transactional rows

### `profiles`

| role | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| anon | ❌ (only via public view) | ❌ | ❌ | ❌ |
| self (client/worker) | ✅ own row (`id = auth.uid()`) | via signup trigger only | ✅ own row, **column-restricted**: `full_name, phone, city_id, language_pref, avatar_url` only | ❌ |
| admin / hr | ✅ all (support/queue lookups) | via `approve-worker` (service role) | ✅ incl. `role`, `is_active` | ❌ |
| owner | ✅ read (oversight) | ❌ | ❌ | ❌ |

`role` and `is_active` are **excluded** from the self-UPDATE column list —
privilege escalation is structurally impossible (security-and-privacy §4).
INSERT is never a direct client op: a trigger on `auth.users` creates the
client row; `approve-worker` creates the worker row. DELETE: none — deletion
anonymizes via `delete-user-data`.

### `client_addresses`

| role | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| client (owner) | ✅ own (`client_id = auth.uid()`) | ✅ WITH CHECK `client_id = auth.uid()` | ✅ own rows (`label, address, city_id, area, is_default`) | ✅ own rows |
| admin / hr | ❌ (not a support surface in MVP) | ❌ | ❌ | ❌ |
| worker / anon / owner | ❌ | ❌ | ❌ | ❌ |

The client's own reusable saved-address book (schema §1.2) backing the
dashboard's saved-addresses card (APP-16) and the booking form's default
service address (APP-13). **The one family-b table that permits `DELETE`** —
a client removing an address from their *own* book is genuine deletion, not a
status transition, because nothing else references it (a booking snapshots its
`service_address` at creation, so removing a saved address never corrupts
appointment history). Strictly self-scoped: even admin/hr have no policy —
it is the client's private address list, not vetting or support data.

### `worker_profiles` (source row), `worker_subcategories`, `worker_service_areas`, `availability_windows`

| role | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| anon | ❌ (public view only) | ❌ | ❌ | ❌ |
| owning worker | ✅ own (`id = auth.uid()` / `worker_id → auth.uid()`) | ✅ own child rows | ✅ own, **excluding** `status`, `rating_avg`, `rating_count`, `suspended_reason` | ✅ own child rows (subcategories/areas/availability) |
| client | ❌ base row (sees the public view instead) | ❌ | ❌ | ❌ |
| admin / hr | ✅ all | via `approve-worker` | ✅ incl. `status` (publish/suspend/terminate) | ❌ on `worker_profiles` itself |

Worker edits their *content* (bio, photo path, rate, areas, availability);
publication `status` and denormalized rating aggregates are admin/trigger
controlled (rating recomputed by the `reviews` trigger). Child join tables
cascade-delete from the worker profile but are worker-editable for their own
rows. FR-13/UC-13.

### `appointments`

| role | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| client | ✅ own (`client_id = auth.uid()`) | ✅ WITH CHECK `client_id = auth.uid()` AND `status='requested'` | ❌ (client cancels via status→`cancelled`, column-scoped: `status`, `cancellation_reason` only) | ❌ |
| worker | ✅ own (`worker_id → auth.uid()`) | ❌ | ✅ column-scoped: `status` (accept/reject), `accepted_start/end`, `rejection_reason` — **not** price or patient fields | ❌ |
| admin / hr | ✅ all | ❌ | via `admin-cancel-appointment` (Edge Fn) | ❌ |
| anon / owner | ❌ | ❌ | ❌ | ❌ |

Trigger enforces legal transitions (`requested→accepted|rejected`,
`accepted→in_progress→completed→rated`, `requested|accepted→cancelled`).
Column grants + trigger together stop a worker from editing price/patient
data. No DELETE for anyone — cancellation is a status (FR-6). Admin cancel is
an Edge Function because it is cross-principal + must write `admin_actions` +
notify both parties atomically (interface-design.md §1.11).

### `shift_events`

| role | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| worker | ✅ events on own appointment | ✅ own accepted appointment; event types except `cancelled_by_client` | ❌ | ❌ |
| client | ✅ events on own appointment | ✅ only `cancelled_by_client` on own appointment | ❌ | ❌ |
| admin / hr | ✅ all | ❌ | ❌ | ❌ |

Append-only by policy (no UPDATE/DELETE): a mis-tap is corrected by a new
event, never an edit (schema §5.2). GPS coords optional; browser Geolocation,
no Edge Function.

### `permanent_staff_requests`

| role | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| client | ✅ own (`client_id = auth.uid()`) | ✅ WITH CHECK `client_id = auth.uid()`, `status='submitted'` | ❌ (lifecycle is admin-driven) | ❌ |
| admin / hr | ✅ all | ❌ | ✅ status + workflow fields | ❌ |
| worker / anon / owner | ❌ | ❌ | ❌ | ❌ |

### `permanent_staff_candidates`

| role | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| client | ✅ candidates on own request | ❌ | ✅ **only** `client_decision` on own request's candidates | ❌ |
| admin / hr | ✅ all | ✅ (propose candidates) | ✅ | ❌ (cascades if parent request removed — not a client op) |
| worker | ❌ (not told they're a candidate until interview) | ❌ | ❌ | ❌ |

### `special_job_applications`

| role | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| client | ✅ own | ✅ WITH CHECK `client_id = auth.uid()`, `status='submitted'` | ❌ | ❌ |
| admin / hr | ✅ all | ❌ | ✅ `status`, `admin_notes`, `matched_worker_id` (triage) | ❌ |
| worker / anon / owner | ❌ | ❌ | ❌ | ❌ |

### `interviews`

| role | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| client | ✅ own (`client_id = auth.uid()`) | ✅ WITH CHECK own, `status='requested'` | ✅ column-scoped where own; `recording_requested` flip | ❌ |
| worker | ✅ own (`worker_id → auth.uid()`) | ❌ | ✅ accept a slot: `status='scheduled'`, `scheduled_start/end` | ❌ |
| admin / hr | ✅ all | ✅ (HR-applicant interviews, pre-account) | ✅ | ❌ |
| anon / owner | ❌ | ❌ | ❌ | ❌ |

Room creation on `status='scheduled'` is a webhook Edge Function
(`create-interview-room`), not a client write; joining is gated by
`issue-meeting-token` (the Daily secret is why it's a function). The bare
`interviews` SELECT policy already limits visibility to participants — the
token function re-asserts it before calling Daily (FR-9).

### `consents`

| role | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| self (subject) | ✅ own (`subject_id = auth.uid()`) | ✅ WITH CHECK `subject_id = auth.uid()` (e.g. in-call recording consent tap) | ❌ | ❌ |
| admin / hr | ✅ all (audit) | ✅ (data-processing consent capture) | ❌ | ❌ |

**Append-only**: no UPDATE/DELETE policy for any role, plus a trigger rejects
both even from service-role/definer contexts (schema §7.2). Revocation =
a new row with `revoked_at`. Straddles families b (subject reads own) and c
(audit-grade immutability) — catalogued here for the subject-scope, immutability
per family c.

### `reviews` (authoring + moderation)

| role | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| anon / any authenticated | ✅ `moderation_status='visible'` (public facet) | ❌ | ❌ | ❌ |
| client | ✅ own authored | ✅ WITH CHECK own completed appointment; `unique(appointment_id)` blocks double-review | ❌ | ❌ |
| worker (subject) | ✅ reviews about self | ❌ | ✅ **only** `moderation_status`→`flagged` on reviews about self (abuse report, FR-10) | ❌ |
| admin / hr | ✅ all | ❌ | ✅ `moderation_status` (hide/restore), `moderated_by` | ❌ |

Reviews are live on insert (moderation is exception-handling, not a
pre-publish queue). Rating aggregate trigger recomputes `worker_profiles`
counts from `visible` rows only.

### `notifications`

| role | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| self (recipient) | ✅ own (`recipient_id = auth.uid()`) | ❌ | ✅ **only** `read_at` on own rows | ❌ |
| admin / hr | ❌ (not a support surface in MVP) | ❌ | ❌ | ❌ |

Inserts come exclusively from the `notify` Edge Function (service role) — no
role can forge a notification. Per-user Realtime subscription is RLS-authorized
by this same SELECT predicate (supabase-plan.md §5).

### `payments`

| role | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| worker | ✅ own appointment's payment | ✅ mark-paid on own accepted appointment (amount, method, proof) | ❌ | ❌ |
| client | ✅ own appointment's/placement's payment | ❌ | ✅ **only** `status`→`confirmed`\|`disputed` on own | ❌ |
| admin / hr | ✅ all | ✅ (placement-fee payments) | ✅ dispute handling | ❌ |
| owner | ✅ read (oversight) | ❌ | ❌ | ❌ |

`commission-calc` (service-role webhook) fires on `status→confirmed`. Gateway
columns are nullable/unused in MVP; phase-2 `payment-webhook` writes them.
`chk_payment_scope` guarantees exactly one of appointment/placement scope.

### `disputes`

| role | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| client / worker (party to the appointment) | ✅ own — raised by or party to the disputed appointment (`raised_by = auth.uid()` OR `owns_client`/`owns_worker` on the appointment) | ✅ WITH CHECK `raised_by = auth.uid()` AND party to the appointment; `status='open'` | ❌ (lifecycle is admin-driven) | ❌ |
| admin / hr | ✅ all (case queue) | ❌ | ✅ `status`, `assigned_admin`, `resolution_note`, `resolved_by/at` | ❌ |
| anon / owner | ❌ | ❌ | ❌ | ❌ |

First-class dispute case record (schema §9.1b) behind APP-18's `Dispute`
action and APP-27's `Intervene → resolution form` — distinct from the
`payments.status='disputed'` money-side flag (`payment_id` links the two when
the case *is* about a payment; disputes also cover service-quality/no-show/
safety with no payment row). No `DELETE`: `resolved`/`rejected` are terminal
statuses that preserve the record. **Admin status changes are audited by the
`emit_admin_action('resolve_dispute','dispute')` trigger** (schema §11.1), so
resolving a case writes an append-only `admin_actions` row *without* needing an
Edge Function — consistent with the direct-admin-CRUD audit pattern
(supabase-plan.md §4). The client-visibility scope here is deliberate: a party
must see the status of a dispute they raised (unlike vetting data in family c).

### phase-2 `recordings` (reserved, no MVP writer)

| role | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| all end users | ❌ | ❌ | ❌ | ❌ |
| admin / hr | ✅ (participants + admin, retention-bound) — policy added with the phase-2 writer | service-role fn only | ❌ | retention sweep (service role) |

No MVP policy beyond default-deny; catalogued for completeness. `consent_ids`
must be non-empty (schema §7.3, security-and-privacy §3).

---

## family c — sensitive vetting data (no end-user access)

### `worker_applications`, `worker_application_subcategories`, `application_documents`

| role | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| anon | ❌ (no policy) | ❌ — spam killed at the policy layer; only `submit-worker-application` (service role) inserts | ❌ | ❌ |
| client / worker / owner | ❌ (no policy at all — a worker cannot even read their own past application in MVP) | ❌ | ❌ | ❌ |
| admin / hr | ✅ all | via Edge Fn | ✅ **only** application status fields (`status`, `rejection_reason`, `reviewed_by/at`) | ❌ |

The absence of an anon INSERT policy is itself the anti-spam control (Turnstile
is the second layer, in the function). Application document *bytes* are in the
private `application-docs` bucket, reachable only by admin via ≤10-min signed
URLs (security-and-privacy §2).

### `verifications`

| role | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| admin / hr | ✅ all | ✅ (record a check: method, result, note, reference) | ❌ | ❌ |
| everyone else | ❌ | ❌ | ❌ | ❌ |

**Append-only** enforced by trigger even against service-role (schema §2.3).
One row per check performed; the "required checks passed" gate is asserted in
`approve-worker`, not in SQL (a set-of-rows business rule). FR-3.

---

## family d — money & oversight

### `commission_rates`

| role | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| admin | ✅ all | ✅ (new versioned rate) | ✅ (audited; `effective_to` close-out) | ❌ |
| owner | ✅ read | ❌ | ❌ | ❌ |
| worker / client / anon | ❌ | ❌ | ❌ | ❌ |

Rate changes are versioned rows (`effective_from`/`effective_to`), and each
write emits an `admin_actions` entry.

### `commission_ledger`

| role | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| worker | ✅ **own** rows only (`worker_id → auth.uid()`) — must see what they owe | ❌ | ❌ | ❌ |
| admin | ✅ all | via `commission-calc` (service role) | ❌ | ❌ |
| owner | ✅ read (analytics) | ❌ | ❌ | ❌ |
| client / anon | ❌ | ❌ | ❌ | ❌ |

**Append-only** (trigger). Corrections are reversal rows (negative amount
referencing the same `payment_id`), never UPDATE (schema §9.3). `commission-calc`
is idempotent per `payment_id`.

---

## audit & oversight tables

### `admin_actions`

| role | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| admin / hr / owner | ✅ all (audit-review UI) | via Edge Fns only (never direct — even for admin) | ❌ | ❌ |
| client / worker / anon | ❌ | ❌ | ❌ | ❌ |

**Append-only** (trigger). Every privileged Edge Function writes exactly one
row here (schema §11, supabase-plan.md §4). Generic `target_type`/`target_id`
so one query answers "what did an admin do and why."

---

## owner role — cross-cutting note

`owner` is **read-only oversight** (requirements §2, FR-15): SELECT on
`worker_public_profiles`, `payments`, `commission_ledger`, `commission_rates`,
`admin_actions`, and analytics views. It has **no INSERT/UPDATE/DELETE anywhere**
and no read access to raw vetting PII (family c) beyond what audit rows expose.
Implemented as SELECT-only policies (or dedicated analytics views granted to
`owner`) rather than table writes.

---

## cross-check — every schema table is accounted for

| # | table (database-schema.md) | family | catalogued in |
|---|---|---|---|
| 1 | `profiles` | b | §family b |
| 2 | `client_addresses` | b | §family b |
| 3 | `worker_applications` | c | §family c |
| 4 | `worker_application_subcategories` | c | §family c |
| 5 | `application_documents` | c | §family c |
| 6 | `verifications` | c | §family c |
| 7 | `cities` | a | §family a |
| 8 | `city_areas` | a | §family a |
| 9 | `categories` | a | §family a |
| 10 | `subcategories` | a | §family a |
| 11 | `worker_profiles` | b (source) / a (via view) | §family b |
| 12 | `worker_subcategories` | b | §family b |
| 13 | `worker_service_areas` | b | §family b |
| 14 | `availability_windows` | b | §family b |
| — | `worker_public_profiles` (VIEW, not a base table) | a | §family a |
| 15 | `appointments` | b | §family b |
| 16 | `shift_events` | b | §family b |
| 17 | `permanent_staff_requests` | b | §family b |
| 18 | `permanent_staff_candidates` | b | §family b |
| 19 | `special_job_applications` | b | §family b |
| 20 | `interviews` | b | §family b |
| 21 | `consents` | b/c (subject read + append-only) | §family b |
| 22 | `recordings` (phase-2) | b (reserved) | §family b |
| 23 | `reviews` | a (read) + b (authoring/moderation) | §family a + b |
| 24 | `payments` | b | §family b |
| 25 | `disputes` | b | §family b |
| 26 | `commission_rates` | d | §family d |
| 27 | `commission_ledger` | d | §family d |
| 28 | `notifications` | b | §family b |
| 29 | `admin_actions` | c/audit | §audit tables |

All **29 base tables + 1 view** (`worker_public_profiles`) from
`database-schema.md` have an explicit row here — no table is left to
default-deny by accident; default-deny is the *baseline*, and every allow
above is an explicit, reviewed grant.

> **Count reconciled with System Design (2026-07-19)**: the schema is now
> **29 base tables + 1 view**. The earlier "26 base" figure was corrected and
> three tables were added this round — `client_addresses` (§1.2, saved-address
> book), `city_areas` (§3.1b, neighborhood dropdown source), and `disputes`
> (§9.1b, first-class dispute case) — all catalogued above. Schema §14 now
> also states 29 base + 1 view; the two docs agree.
</content>
