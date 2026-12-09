# security and privacy — mehfooz ghar

Consolidates how the platform handles sensitive data: CNIC/certificate
storage, interview-recording consent, the RLS threat model, secrets, and a
data-retention/deletion policy. This is the single artifact a security or
legal reviewer should read; it pulls together controls scattered across
`system-architecture.md` §7, `supabase-plan.md` §2–3,
`environments-and-operations.md` §2, and the legal notes in
`feasibility-analysis.md` §4.

Governing principle (ADR-06): **the database is the security boundary.**
Everything the browser can do is bounded by RLS; everything privileged runs
in an Edge Function holding the service-role key with its own explicit
authorization check. Client code and even Edge Functions are treated as
untrusted-by-default. UI route gating is UX, never security.

Legal frame (`feasibility-analysis.md` §4): Pakistan has **no comprehensive
data-protection law in force** yet (the PDP Bill is a 2023/2025 draft), but it
is GDPR-flavored and provincial healthcare rules already require patient-record
confidentiality. We build to the draft standard now — explicit consent,
minimum collection, encryption at rest, role-based access, deletion on
request — and PECA (amended Jan 2025) makes all-party recording consent a hard
requirement, not a nicety.

`**[verify]**` marks a legal/vendor fact to re-confirm before launch.

---

## 1. data classification

| class | examples | storage | who can read |
|---|---|---|---|
| **highly sensitive PII** | CNIC number, CNIC/selfie images, certificates, NADRA reference | `worker_applications` (number), `application-docs` bucket (images) | admin/hr only (family c) |
| **sensitive (health)** | patient name/age/notes on a booking | `appointments`/`permanent_staff_requests` (snapshot) | the two booking parties + admin |
| **consent & audit** | consents, verifications, admin_actions, commission_ledger | Postgres, append-only | admin/hr/owner (per family) |
| **contact PII** | client/worker name, phone, email | `profiles` | self + admin; whitelisted display name only in public view |
| **public** | display name, photo, rating, rate, city, bio | `worker_public_profiles` (view) | anyone (anon) |
| **recording media** | interview recordings (consent-gated), phase-2 shift | Daily cloud / `recordings` bucket | participants + admin, retention-bound |

The public view (`worker_public_profiles`, schema §4.2) is the column
whitelist: CNIC, phone, exact address, and raw application data never appear
in any anon-readable surface.

---

## 2. CNIC & certificate storage

**Bucket**: `application-docs`, **private** (`supabase-plan.md` §3). Holds CNIC
front/back, selfie, certificates, reference letters, keyed
`application_id/<doc_type>`. The DB stores only `application_documents.storage_path`
— never a public URL, never the bytes.

**Write path**: the browser never uploads through the Next.js server. The
`submit-worker-application` Edge Function issues short-lived **signed upload
URLs**; the applicant's browser PUTs directly to Storage. This keeps document
bytes off our server logs and out of the app's request/response cycle.

**Read path**: admin views a document through a **signed download URL with a
TTL of 10 minutes (600 s)** — this is the concrete, canonical value (the
enforced ceiling; nothing needs a longer window and shorter risks cutting off
an in-progress review). The URL is minted on demand by the admin flow and
**never persisted** — not in a DB column, not in a notification, not in an
email, not in a log (`system-architecture.md` §7). Each document is
fetch-fresh on open and re-opening re-mints, so the window is bounded per view.
A leaked URL expires in ≤10 minutes and grants access to one object only. This
is the value Design surfaces in the APP-25 "Link expires in m:ss" countdown
chip (countdown starts at 10:00).

**Bucket hardening**:
- MIME/type allowlist (images + PDF) and size cap (≤ 10 MB) at the bucket
  level **[verify the cap fits real certificate scans at build]**.
- Storage RLS policies restrict the private buckets so no `anon`/`authenticated`
  role can list or read objects directly — access is exclusively via
  service-role-minted signed URLs (migration `0014_storage_buckets.sql`).
- `profile-photos` is the only public bucket (post-approval display photos);
  it holds nothing sensitive by construction.

**CNIC number** (the 13-digit string, distinct from the image) lives on
`worker_applications.cnic_number`, readable only under family-c admin/hr
policies. It is intentionally **not unique** (re-applications allowed) and is
never exposed to any client-facing surface or the public view.

---

## 3. interview-recording consent (PECA / consent)

PECA's interception/privacy provisions (`feasibility-analysis.md` §4) make
recording without all-party consent a legal exposure. Controls:

- **Off by default.** Daily cloud recording is disabled on every room
  (`create-interview-room` sets no auto-recording); the Prebuilt UI shows the
  recording indicator natively when it is ever on.
- **All-party, in-call, logged.** Recording can start only after *both*
  interview participants tap consent in-call. Each tap writes one **append-only**
  `consents` row (`scope='recording'`, `reference_type='interview'`,
  `reference_id=interviews.id`, `policy_version`, `granted_at`) — schema §7.2.
  Revocation is a *new* row with `revoked_at`, never an update, so the full
  consent history is preserved.
- **Guardrail on the media row.** A `recordings` row (phase-2 writer, schema
  §7.3) requires a non-empty `consent_ids` array — a recording cannot exist
  without referenced consent rows.
- **Data-processing consent** at collection: client booking forms (APP-13) and
  worker applications (APP-8) capture a `scope='data_processing'` consent (what,
  who, when, policy version) — the draft law's "explicit consent" item. The
  **canonical launch policy version is `v1.0`** (this replaces Design's `v1.3`
  placeholder). Versioning rule: the string stored in `consents.policy_version`
  is the version of the published data-processing policy text; bump it (`v1.1`,
  `v2.0`, …) only when that text materially changes, and never rewrite existing
  rows — a consent row records the policy version the user actually agreed to.
  Recording consents (`scope='recording'`) stamp the same `policy_version`
  string. Both surfaces write a `consents` row on submit.
- Phase-2 shift surveillance (P2-1) reuses this exact `consents` pattern but
  with a **three-party** subject set (worker + client + patient/household) and
  its own retention rule — deliberately deferred and consent-gated
  (`feasibility-analysis.md` §4, ADR-01 phase-2 note).

**Design dependency for the Design agent**: the interview page needs an
explicit consent UI (request-recording control, per-party consent state, an
always-visible recording indicator) and a revoke control — this is a legal
requirement, not optional polish.

---

## 4. RLS threat model — what a malicious authenticated client cannot reach

Threat actor: a legitimately-authenticated user (valid client or worker JWT)
who crafts arbitrary PostgREST/`supabase-js` calls and Edge Function invocations
against the API, trying to read or mutate data they should not. This is the
realistic attacker — the marketplace-leak classic (client A reads client B's
booking by guessing an ID). Defense is structural, not disciplinary
(ADR-06): there is no app layer that can "forget a where clause" because the
`where` lives in the policy.

| attack attempt | why it fails |
|---|---|
| Read another client's appointment / patient notes by ID | `appointments` SELECT policy requires `client_id = auth.uid()` OR the worker-of-record OR admin; a stranger's row returns zero rows (family b) |
| Read a worker's CNIC image / application | `application-docs` is private + family-c tables have **no** end-user policy → default-deny; even the owning worker cannot read their own historic application in MVP |
| Escalate own role to admin (`update profiles set role='admin'`) | `profiles` UPDATE policy is column-restricted — `role` and `is_active` are excluded; only service-role/admin flows write them. The JWT claim is minted by the auth hook reading the DB, not from client input |
| Forge the `user_role` JWT claim | the claim is signed by Supabase Auth at mint via the Custom Access Token hook; a client cannot mint or alter a signed JWT |
| Insert a fake "passed" verification to self-approve | `verifications` has no client INSERT policy (family c, service-role only); approval runs through `approve-worker` which re-asserts required checks server-side |
| Insert a worker_application flood (spam the vetting queue) | `anon` has no INSERT policy on `worker_applications`; the only writer is `submit-worker-application`, gated by Turnstile |
| Tamper with the audit trail / commission ledger | `verifications`, `consents`, `admin_actions`, `commission_ledger` have no UPDATE/DELETE policy for any role, and a DB trigger rejects UPDATE/DELETE **even from definer/service-role contexts** — append-only is enforced at the database, not by convention |
| Confirm a payment on someone else's booking to trigger commission | `payments` UPDATE to `confirmed` is scoped to the booking's own client; `commission-calc` is a service-role webhook, not client-callable |
| Join an interview they are not party to via a leaked room URL | Daily rooms are `private`; joining needs a meeting token minted by `issue-meeting-token`, which asserts the caller is the interview's client/worker/admin — the URL alone is useless (FR-9) |
| Mark self published / unsuspend own profile | `worker_profiles.status` is admin/service-role controlled; a worker edits only source fields (bio, rate, areas, availability), not publication state |
| Read all workers' private contact via the public view | the view exposes a whitelist (display name, photo, rating, rate, city) and filters `status='published'`; base `profiles`/`worker_profiles` cross-user reads are denied |
| Call an admin-only Edge Function with a client JWT | every privileged function re-checks the JWT role **before** using the service role (`supabase-plan.md` §4 convention) — RLS-passing is not assumed from the transport |

**Residual risks acknowledged**: (a) the service-role key itself is
all-powerful — its exposure is the single worst case, mitigated by keeping it
only in Edge Function secrets and same-day rotation on any suspicion (§6); (b)
a bug in a policy predicate is possible — mitigated by the CI RLS deny-case
tests (`rls-policy-catalog.md`, `environments-and-operations.md` §3) that
assert the cross-tenant cases above run on every PR; (c) a compromised admin
account has broad read — mitigated by append-only audit (`admin_actions`)
making every privileged action attributable.

Full per-table predicate matrix: `rls-policy-catalog.md`.

---

## 5. no-sensitive-data-in-transit-metadata

- **No patient data in URLs/query strings**: routes use opaque UUIDs only;
  patient fields travel in request bodies, never path/query params
  (`system-architecture.md` §7). This is also the platform-wide privacy rule.
- **No payloads in logs**: Edge Functions log IDs, never body content; Sentry
  scrubbing rules strip patient fields and document paths
  (`environments-and-operations.md` §5). Log retention is short (1–3 days on
  Supabase/Vercel) **[verify window]**.
- **Encryption in transit**: TLS everywhere (Vercel, Supabase, Daily,
  Storage); **at rest**: Supabase-managed AES-256 on Postgres and Storage.
- **Data residency**: Singapore (ADR-10) — a deliberate choice to keep
  Pakistani citizens' CNIC/patient data out of India; the draft PDP law's
  localization stance is not in force **[verify before launch — counsel item]**.

---

## 6. secrets handling (summary; full table in environments-and-operations.md §2)

- **Service-role key**: Edge Function secrets only. Never in Vercel env, never
  in the browser bundle, never in git. It bypasses RLS — treat as the crown
  jewel; rotate first and same-day on any offboarding or suspected exposure.
- **Third-party keys** (Daily, Resend, SMS, Turnstile secret, Webflow):
  Edge Function secrets, per environment.
- **Public keys** (Supabase URL + anon key, Turnstile *site* key): Vercel env,
  browser-safe by design because RLS is the real boundary.
- **CI secrets** (Supabase access token, Vercel token): GitHub Actions
  encrypted secrets, masked in logs.
- No secret is ever shared over chat; the password manager and each platform's
  secret store are the source of truth (regenerate-don't-restore).

---

## 7. data retention & deletion policy

Aligned to the draft PDP law's "minimum collection" + "deletion on request"
and to feasibility §4. Deletion is executed by the `delete-user-data` Edge
Function (interface-design.md §1.9), which is itself an auditable admin action.

| data | retention stance | deletion behavior |
|---|---|---|
| CNIC/certificate images (`application-docs`) | kept while the worker is active; on deletion request or account termination, **hard-deleted** from Storage | hard delete objects; `application_documents` metadata rows anonymized/removed |
| CNIC number, application PII | retained for the audit window tied to the worker relationship | scrubbed on deletion; the `verifications` audit rows remain (see below) |
| patient snapshot on bookings | minimized by design — embedded per-booking, no reusable `patients` table (schema §5.1); no cross-booking patient record accrues | `patient_name`/`patient_notes` redacted on deletion request; booking shell + status history retained for the counterparty's records |
| contact PII (`profiles`) | active while the account exists | `full_name`/`phone`/`email` scrambled; row kept so FKs and others' history stay intact |
| interview recordings | consent-gated; **not routinely retained in MVP** (recording off by default) | any stored recording deleted on request; `recordings.retention_expires_at` (phase-2) defaults to +30 days with a sweep job |
| payment proofs (`payment-proofs`) | kept for the dispute/accounting window | hard-deleted on user deletion |
| **audit trail** (`verifications`, `admin_actions`, `commission_ledger`, `consents`) | **retained — never deleted** | deliberately excluded from deletion: these are append-only governance records; they are *about* an action, and after PII scrubbing they no longer point to identifiable personal content while preserving "what happened and why" |

**Deletion mechanics** (why anonymize, not hard-delete): transactional and
ledger rows that other parties' history depends on are anonymized in place
rather than row-deleted, so a client's deletion does not corrupt a worker's
earnings ledger or the platform's audit trail. `delete-user-data` never
touches audit rows that reference the deleted user merely as an *actor* on
someone else's record (that would erase everyone else's trail).

**Retention windows are set with counsel** before launch **[verify]** — the
table encodes the *shape* of the policy (what is scrubbed vs. preserved vs.
hard-deleted); the exact durations are a legal decision once the PDP Act's
final text and any healthcare-record retention rules are known. **Recommended
default windows** to ratify are now enumerated in `feasibility-analysis.md`
**§4a** (Analyst, 2026-07-19): CNIC/application PII active +12mo; patient
snapshot 24mo (**watch item**: a healthcare-record rule may force this
*higher* — do not hard-code deletion below whatever counsel confirms); contact
PII scrubbed within 30d of request; recordings 30d; payment/financial records
~6yr statutory; audit trail indefinite with PII scrubbed; logs 1–3d. All carry
`[verify w/ counsel]` — they are defaults to ratify, so build is not blocked.

**Breach posture**: on suspected data exposure (SEV1,
`environments-and-operations.md` §6), rotate the service-role key first,
contain, then disclose to affected users per the PECA/PDP posture — a
documented runbook step, not a rehearsed drill at MVP scale.
</content>
