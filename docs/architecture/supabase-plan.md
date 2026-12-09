# supabase plan — mehfooz ghar

How each Supabase capability is used. Schema DDL is owned by the System
Design agent — `docs/system-design/database-schema.md` is the source of
truth for tables/columns; this document defines the *policy and usage
architecture* those tables must satisfy. Table names are indicative.

Project: one Supabase project per environment (ADR-12); production in
`ap-southeast-1` Singapore (ADR-10).

---

## 1. auth

### identities and roles

| role | how the account is born | claim value |
|---|---|---|
| client | self-service signup (UC-02), email or phone + password, OTP verify | `client` |
| worker | **never self-service** — created by `approve-worker` Edge Function after vetting (UC-12), invite flow | `worker` |
| admin | created by existing admin; first admin seeded at project setup | `admin` |
| hr | same surface as admin in MVP, distinct value for phase-2 permission split | `hr` |
| owner | seeded; read-only analytics policies | `owner` |

- Role is stored in `profiles.role` (one profile row per auth user,
  created by trigger on signup / by `approve-worker`).
- A **Custom Access Token hook** injects `user_role` into the JWT at
  token mint. RLS policies read `(auth.jwt() ->> 'user_role')`. The hook
  is the *only* writer of the claim; `profiles.role` is only updatable by
  admin policies. Role change → force re-login.
- **OTP**: email OTP via built-in Auth email (through Resend SMTP);
  phone OTP via the **Send SMS auth hook** → `send-auth-sms` Edge
  Function → local SMS gateway (`integrations.md`). This keeps Supabase
  Auth's OTP state machine while using a Pakistan-deliverable sender.
- Password policy: Supabase defaults + leaked-password protection on.
- Applicants (UC-01) have **no auth identity at all** — applications are
  keyed by application ID + contact info until approval.

### session handling in the app

`@supabase/ssr` cookie sessions so server components can render
RLS-scoped data. The service-role key exists **only** in Edge Function
secrets — never in Vercel env, never in the browser bundle.

## 2. postgres + rls — policy philosophy per table family

Baseline: **RLS enabled on every table, default deny.** Public access is
an explicit grant, not an absence of policy. All state-machine transitions
(appointment status, application status) are additionally constrained by
triggers so that even a permitted role cannot skip states.

### family a — public catalog (anon read)

`categories`, `subcategories`, `worker_public_profiles` (view),
`reviews` (published only)

- `SELECT`: `anon` and `authenticated` — but **only via a public view /
  column whitelist**. The public profile view exposes photo, display
  name, verified badge, rating aggregate, experience, city, rate — never
  CNIC, phone, exact address, or documents. View filters
  `status = 'published'`, so suspension removes a worker from public
  view instantly (ADR-03 freshness argument).
- Writes: admin-only (categories) or system-derived (rating aggregates
  via trigger). Workers edit their profile *source* row (family b);
  publication state is admin-controlled.

### family b — party-scoped transactional rows

`appointments`, `permanent_requests`, `special_jobs`, `interviews`,
`payments`, `shift_events`, `reviews` (authoring), `notifications`,
`worker_profiles` (source), `availability`

- `SELECT`/`UPDATE`: only the named participants — policies check
  `client_id = auth.uid()` OR `worker_id = auth.uid()` (via the worker's
  profile), plus admin/hr override policy for queue management.
- `INSERT`: the initiating party only (client inserts appointment
  requests; worker inserts shift events on own accepted appointments;
  either party never inserts for the other).
- `UPDATE` is column-scoped where it matters: a worker may flip
  `status requested→accepted/rejected` and shift fields, but not price
  or patient details; enforced by trigger + column grants, not trust.
- `DELETE`: nobody (cancellations are status transitions, preserving
  history).
- `notifications`: `SELECT`/`UPDATE(read_at)` own rows only; inserts by
  service role (the `notify` function) only.

### family c — sensitive vetting data (no end-user access)

`worker_applications`, `application_documents` (metadata),
`verifications`, `audit_log`, `consents`

- End users (`client`, `worker`): **no policies at all** → no access.
  A worker does not read their own historic application in MVP (their
  approved profile is the product surface; revisit if support burden
  demands it).
- `admin`/`hr`: `SELECT` everything; `INSERT` verifications and audit
  entries; `UPDATE` restricted to application status fields.
- **Insert-only invariant**: `verifications`, `audit_log`, `consents`
  have no `UPDATE`/`DELETE` policy for any role, and a DB trigger
  rejects both even from definer contexts — immutability is enforced at
  the database (FR-3, NFR trust/auditability).
- Inserts of applications themselves come from the
  `submit-worker-application` function (service role) — `anon` has no
  insert policy, which kills junk-row spam at the policy layer;
  Turnstile kills it at the function layer.

### family d — money and oversight

`commission_ledger`, `commission_rates`, analytics views

- `admin`: full read; rate table writes audited.
- `worker`: `SELECT` own ledger rows only (they must see what they owe).
- `owner`: `SELECT`-only policies across analytics views (read-only
  oversight per requirements §2).
- Ledger rows are written only by `commission-calc` (service role);
  insert-only like family c.

### policy testing

RLS policies are code: every policy ships with pgTAP (or scripted
supabase-js) tests asserting the deny cases — "client B cannot read
client A's appointment" is a CI test, not a hope. See
`environments-and-operations.md` §ci.

## 3. storage

| bucket | visibility | contents | write path | read path |
|---|---|---|---|---|
| `application-docs` | private | CNIC front/back, selfie, certificates, reference letters — keyed `application_id/...` | signed upload URLs issued by `submit-worker-application` | admin UI via signed URLs, **TTL 10 min (600 s)**, minted on demand, never persisted (APP-25 countdown; security-and-privacy §2) |
| `profile-photos` | public | worker display photos (post-approval), category imagery | worker updates own path (RLS storage policy on owner folder); admin override | public CDN URL (transformed/resized) |
| `payment-proofs` | private | transfer screenshots attached to payment records | uploading party via signed URL | booking participants + admin, signed URLs |
| `recordings` (phase 2, reserved name) | private | interview/shift recordings if ever stored off-Daily | — | — |

Rules: documents never pass through the Next.js server (browser →
signed URL → Storage directly); no document URL is ever written into a
notification, email, or log; bucket-level size/type limits (images + pdf,
≤ 10 MB) **[verify limits fit certificate scans at build time]**.

## 4. edge functions

| function | trigger | does | secrets used |
|---|---|---|---|
| `submit-worker-application` | HTTP (anon) | verify Turnstile; create application row; issue signed upload URLs; receipt email/SMS | Turnstile, service role, Resend, SMS |
| `approve-worker` | HTTP (admin JWT) | assert verifications complete; create auth user (role=worker) + invite; publish profile; audit; notify | service role |
| `reject-application` | HTTP (admin JWT) | status → rejected + reason; notify applicant; audit | service role, Resend, SMS |
| `create-staff-account` | HTTP (admin JWT) | create an `admin`/`hr` auth user + `profiles` row with role claim; invite; audit; notify (interface-design.md §1.13) | service role, Resend |
| `suspend-worker` | HTTP (admin JWT) | flip `worker_profiles.status → suspended` (drops from public view instantly); write reason; audit; notify worker (interface-design.md §1.14) | service role, Resend, SMS |
| `terminate-worker` | HTTP (admin JWT) | flip `worker_profiles.status → terminated`; optional account deactivation; audit; notify (interface-design.md §1.15) | service role, Resend, SMS |
| `create-interview-room` | DB webhook (`interviews.status → scheduled`) | Daily REST: create private room (exp, max 3); store room on record | Daily API key |
| `issue-meeting-token` | HTTP (participant JWT) | assert caller is a participant/admin of the interview; mint Daily meeting token | Daily API key |
| `notify` | DB webhooks on state transitions (appointments, interviews, requests, payments) | resolve recipients; insert `notifications` rows; fan out email (Resend) + SMS (booking-critical only, FR-11) | Resend, SMS, service role |
| `send-auth-sms` | Supabase Auth "Send SMS" hook | deliver OTP through local gateway | SMS |
| `commission-calc` | DB webhook (`payments.status → confirmed`) | compute commission by service family; insert ledger row | service role |
| `delete-user-data` | HTTP (admin JWT) | deletion-on-request runbook: anonymize transactional rows, purge documents, audit the deletion | service role |
| `sync-featured-workers` | cron (nightly, optional nice-to-have) | push curated published profiles to Webflow CMS collection | Webflow API token |
| `verify-cnic` (phase 2, reserved) | HTTP (admin JWT) | Verisys API call; write `verifications` row with `method='verisys_api'` | NADRA credentials |
| `payment-webhook` (phase 2, reserved) | HTTP (gateway) | HMAC-verify Safepay/PayFast callback; update `payments` gateway columns | gateway secret |

Conventions: every function validates its caller (JWT role or webhook
signature) before touching the service role; every function writes an
`admin_actions` row for privileged mutations; no function logs payload
bodies (IDs only).

### 4.1 two audit paths — Edge Function vs `emit_admin_action()` trigger

The audit invariant is **"every privileged admin mutation leaves an
`admin_actions` row"**, and it is satisfied by two mechanisms that together
cover both the RLS-only and Edge-Function halves of the split (ADR-06):

1. **In-transaction (Edge Function).** Cross-principal, secret-bearing, or
   fan-out operations — `approve-worker`, `reject-application`,
   `create-staff-account`, `suspend-worker`, `terminate-worker`,
   `admin-cancel-appointment`, `delete-user-data` — run as Edge Functions and
   write their `admin_actions` row as one step of the same transaction.
2. **DB trigger (`emit_admin_action()`).** Low-stakes admin writes that are
   *legitimately* plain PostgREST-under-admin-RLS — review moderation
   (`reviews.moderation_status`), category/subcategory CRUD, `commission_rates`
   changes, and dispute resolution (`disputes.status → resolved|rejected`) —
   would each satisfy the RLS-vs-function rule (admin-only, no secret, no
   cross-principal auth, no notify) yet still owe an audit row. Rather than
   promote each to an Edge Function purely to log, an `AFTER` trigger emits the
   row automatically (schema §11.1).

**This trigger path is consistent with the RLS-first philosophy, confirmed.**
The reasoning: the trigger does not *authorize* anything — RLS still decides
who may perform the write (admin/hr policy), exactly as before; the trigger
only *records* a write RLS already permitted. So authorization stays in one
reviewable place (the policies), and the audit row becomes **unbypassable**
because the database writes it, not a caller who might forget. It is
`security definer` solely to insert into the append-only `admin_actions`
table (whose immutability guard blocks UPDATE/DELETE even from definer
contexts), never to widen read/write rights. Net effect: we avoid Edge-Function
boilerplate for genuinely simple admin CRUD **without** creating an
audit-coverage gap — the exact outcome the audit-invariant finding
(status-board 2026-07-19 10:55) asked for. Suspend/terminate/staff-account
stay Edge Functions (path 1) because they are cross-principal and notify —
not because of auditing.

## 5. realtime

Narrow by design (NFR: realtime only where needed):

- **`notifications`** — per-user Postgres Changes subscription
  (filter `user_id = auth.uid()`, RLS-authorized) → notification bell.
- **`appointments` / `interviews`** — row-update subscriptions scoped to
  the dashboards' visible rows → status flips without refresh; interview
  lobby learns "scheduled/room ready" live.
- Not used for: chat (none in MVP), presence (P2-7), location (P2-2).

## 6. what supabase does *not* do here

- Payments money movement (phase 2, external gateway).
- Video media (Daily's infrastructure; Supabase stores only room
  metadata and consent records).
- Marketing content (Webflow).
- Long-running jobs — nothing in MVP needs more than webhook-triggered
  functions; if phase 2 needs queues (recording retention sweeps), start
  with `pg_cron` + a cron-triggered function before adding Redis.
