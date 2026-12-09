# interface design — mehfooz ghar

Two access surfaces, per `docs/architecture/system-architecture.md` §4:

1. **Direct PostgREST** (`supabase-js`, browser → Postgres under RLS) —
   the default for anything a user can safely do to their own rows.
2. **Edge Functions** — used only when a secret, a no-account caller, a
   privileged cross-principal mutation, a multi-step invariant, or a
   fan-out side effect is involved (the five triggers listed in
   `system-architecture.md` §4).

This document is the concrete interface contract for both. Request/response
shapes are TypeScript-like interfaces. All Edge Functions live at
`https://<project>.functions.supabase.co/<name>` and are invoked via
`supabase.functions.invoke(name, { body })`, which attaches the caller's
JWT automatically (or omits it for genuinely anonymous calls).

---

## 1. edge functions

### 1.1 `submit-worker-application`

- **Route**: `POST /submit-worker-application`
- **Auth**: none (anon caller — UC-01 applicants have no account). Abuse
  is mitigated by Cloudflare Turnstile, not auth.
- **Purpose**: create a `worker_applications` row + subcategory links,
  issue signed upload URLs for documents.

```ts
interface SubmitApplicationRequest {
  fullName: string;
  cnicNumber: string;        // 13 digits, format-validated
  phone: string;              // E.164 or local PK format, normalized server-side
  email?: string;
  gender: "male" | "female" | "other" | "prefer_not_to_say";
  dateOfBirth: string;        // ISO date; server asserts age >= 18
  cityId: string;              // uuid, must be an is_launched city
  desiredServiceFamily: "healthcare" | "domestic_office";
  desiredSubcategoryIds: string[];   // 1..5 uuids
  expectedRate?: number;
  expectedRateUnit?: "hourly" | "per_shift" | "monthly";
  yearsExperience?: number;
  coverNote?: string;
  turnstileToken: string;
}

interface SubmitApplicationResponse {
  applicationId: string;
  uploadUrls: {
    docType: "cnic_front" | "cnic_back" | "selfie" | "certificate" | "reference_letter";
    signedUrl: string;
    expiresAt: string;
  }[];
}
```

- **Validation/business rules**: Turnstile token verified first (reject
  before touching DB); `cnicNumber` format-checked (not uniqueness —
  reapplications allowed); `desiredSubcategoryIds` must all resolve to
  active subcategories under `desiredServiceFamily`'s category; `cityId`
  must have `is_launched = true` (MVP is Lahore-only at launch). Writes
  `worker_applications` and `worker_application_subcategories` in one
  transaction. Errors: `400` invalid payload, `403` Turnstile failed,
  `422` unsupported city/subcategory.

### 1.2 `approve-worker`

- **Route**: `POST /approve-worker`
- **Auth**: admin or hr JWT required.
- **Purpose**: the multi-step invariant of UC-12's approve path —
  verification-complete assertion, auth user creation, profile
  publication, and audit must all succeed together or not at all.

```ts
interface ApproveWorkerRequest { applicationId: string; }

interface ApproveWorkerResponse {
  workerProfileId: string;
  workerAuthUserId: string;
}
```

- **Validation/business rules**: caller role checked first (`403` if not
  admin/hr). Asserts `VerificationService.hasRequiredChecks(applicationId)`
  — at least one NADRA-family verification (`manual_everisys`, `sms_8009`,
  or `verisys_api`) with `result='pass'`, plus a `credential` pass if
  `desired_service_family = 'healthcare'`. Asserts `worker_applications.status = 'pending_review'`
  or `'in_review'` (not already approved/rejected — idempotency guard,
  `409` if already actioned). On success: creates the `auth.users` row via
  Auth Admin API, inserts `profiles` (role=worker), inserts
  `worker_profiles` (status starts `unpublished`, flipped to `published`
  once the worker completes minimum profile fields — or published
  immediately in MVP, a build-time UX decision noted here as open),
  updates `worker_applications.status = 'approved'`, inserts one
  `admin_actions` row, triggers `notify`. All in one DB transaction from
  the function; if the Auth user create step fails, the whole function
  errors out (`500`) without partial writes.

### 1.3 `reject-application`

- **Route**: `POST /reject-application`
- **Auth**: admin or hr JWT.

```ts
interface RejectApplicationRequest { applicationId: string; reason: string; }
interface RejectApplicationResponse { ok: true; }
```

- **Validation**: `reason` required, min 10 chars (rejection must be
  explainable, both for the applicant-facing message and for
  `admin_actions`). Asserts current status is not already
  `approved`/`rejected` (`409`). Updates `worker_applications` (status,
  rejection_reason, reviewed_by, reviewed_at), inserts `admin_actions`,
  triggers `notify`. Never touches `auth.users` — no account exists on
  this path, none is created.

### 1.4 `create-interview-room`

- **Route**: DB webhook (not directly callable by clients) fired on
  `interviews` row `UPDATE` where `status` transitions to `scheduled`.
- **Auth**: service role (webhook secret), not user-invoked.

```ts
interface CreateInterviewRoomPayload {
  interviewId: string;
  scheduledStart: string;
  scheduledEnd: string;
}
interface DailyRoomResult { roomName: string; roomUrl: string; }
```

- **Business rules**: calls Daily REST `POST /rooms` with `privacy:
  "private"`, `properties.exp = scheduledEnd + 30min`,
  `properties.max_participants = 3` (client, worker, optional admin),
  `properties.enable_prejoin_ui = true`. Writes `daily_room_name`/
  `daily_room_url` back onto the `interviews` row. On Daily API failure:
  retried via webhook redelivery (Supabase's built-in retry); if still
  failing after retries, the interview row is left with null room fields
  and the UI shows "room pending / ask admin for a link" (ADR-07
  fallback — admin manually sets `meeting_url`).

### 1.5 `issue-meeting-token`

- **Route**: `POST /issue-meeting-token`
- **Auth**: any authenticated JWT — the function itself checks
  participant membership (this is *why* it must be a function: a bare
  RLS `SELECT` on `interviews` already restricts to participants, but
  minting a Daily token requires calling out to Daily's API with a
  secret, which cannot happen from the browser).

```ts
interface IssueMeetingTokenRequest { interviewId: string; }
interface IssueMeetingTokenResponse { token: string; roomUrl: string; expiresAt: string; }
```

- **Validation**: asserts `auth.uid()` equals `interviews.client_id`
  (via `profiles`), the linked `worker_profiles.id`, or the caller's role
  is admin/hr. `403` otherwise. Asserts `interviews.status = 'scheduled'`
  and `now()` is within `[scheduled_start - 10min, scheduled_end +
  30min]` (join window). Mints a Daily meeting token with
  `is_owner: false` for client/worker, `is_owner: true` reserved for
  admin oversight joins, `exp` matching the join window.

### 1.6 `notify`

- **Route**: DB webhook, multiple triggers (appointments, interviews,
  permanent_staff_requests, special_job_applications, payments, reviews
  state transitions). Not directly user-invoked.
- **Auth**: service role.

```ts
interface NotifyPayload {
  eventType: string;              // e.g. 'appointment.accepted'
  table: string;
  recordId: string;
  oldStatus?: string;
  newStatus?: string;
}
```

- **Business rules**: resolves recipient(s) from the changed row (per the
  notification matrix in `business-layer-design.md` §4), inserts one
  `notifications` row per recipient, and fans out to `email` (Resend) and/or
  `sms` (local gateway) per the event's configured channel set. Never
  logs payload bodies — only IDs (privacy NFR). Failure of an outbound
  channel does not fail the DB write; `notifications.channels` records
  what was *attempted*, not guaranteed-delivered.

### 1.7 `send-auth-sms`

- **Route**: Supabase Auth "Send SMS" hook (invoked by Auth internally
  during OTP flows), not directly callable.
- **Auth**: Auth-hook signature verification.

```ts
interface SendAuthSmsPayload { phone: string; otp: string; type: "signup" | "recovery"; }
```

- **Business rules**: delivers OTP through the local Pakistani SMS
  gateway (`integrations.md` §3) instead of Twilio. On gateway failure,
  the signup flow offers email OTP as a fallback (handled client-side by
  offering both channels at signup, not a server retry).

### 1.8 `commission-calc`

- **Route**: DB webhook on `payments` row `UPDATE` where `status`
  transitions to `confirmed`.
- **Auth**: service role.

```ts
interface CommissionCalcPayload { paymentId: string; }
interface CommissionCalcResult { ledgerEntryId: string; commissionAmount: number; }
```

- **Why a function, not a trigger.** `commission-calc` uses no secret and
  no external principal — it is a pure in-DB derivation, so it *could* be a
  plain Postgres trigger and would not violate the RLS-vs-Edge-Function
  split. It is kept as a service-role Edge Function deliberately, for two
  reasons: (1) **testability** — the rate-resolution + rounding logic is
  unit-tested in TypeScript against fixtures, not only via pgTAP; (2)
  **consistency with its phase-2 siblings** — `payment-webhook` and
  `verify-cnic` plug into the same ledger through the same function
  boundary, so the write path to `commission_ledger` stays single-shaped
  when a gateway ships. This is a chosen exception, noted so it doesn't read
  as an inconsistency.
- **Business rules**: resolves the payment's scope (`appointment_id` →
  worker's service family via `subcategory → category.family`, or
  `permanent_request_id` → its subcategory's family), looks up the
  currently-effective `commission_rates` row
  (`effective_from <= now() < coalesce(effective_to, 'infinity')`) for
  that `(service_family, rate_type)`, computes
  `commission_amount = amount * percentage / 100`, inserts one
  `commission_ledger` row. Idempotent per `payment_id` — a unique
  constraint (`unique(payment_id)` conceptually, or an existence check in
  the function) prevents double-posting on webhook redelivery.

### 1.9 `delete-user-data`

- **Route**: `POST /delete-user-data`
- **Auth**: admin JWT only (self-service deletion request routes through
  admin action logging — a user *requests* deletion via a support form;
  admin executes it, which is itself an auditable action).

```ts
interface DeleteUserDataRequest { profileId: string; reason: string; }
interface DeleteUserDataResponse { ok: true; anonymizedTables: string[]; }
```

- **Business rules**: the deletion-on-request runbook — anonymizes PII
  columns on transactional rows (`profiles.full_name/phone/email`
  scrambled, `appointments.patient_name/patient_notes` redacted) rather
  than hard-deleting rows that other tables' history depends on
  (`commission_ledger`, `admin_actions` stay intact but no longer point
  to identifiable data); hard-deletes objects in `application-docs` and
  `payment-proofs` Storage for that user; inserts an `admin_actions` row
  documenting the deletion itself. Does not touch `verifications` or
  `admin_actions` rows about *other* people that happen to reference this
  user as an actor (audit integrity for everyone else's trail).

### 1.10 `sync-featured-workers`

- **Route**: cron (nightly), optional/cuttable per `integrations.md` §5.
- **Auth**: none (system cron), Webflow token in secrets.

```ts
interface SyncFeaturedWorkersResult { pushed: number; }
```

- **Business rules**: reads up to 12 `worker_public_profiles` rows curated
  by an admin flag (`is_featured` — a column addable to `worker_profiles`
  at build time, not listed in the MVP schema above since it's UI-curation
  metadata, not core domain), upserts into a Webflow CMS collection by
  worker ID. Non-critical: failure leaves the previous batch live.

### 1.11 `admin-cancel-appointment` *(new — not in the original supabase-plan.md inventory, added here to cover UC 4.7.10's admin-oversight flow)*

- **Route**: `POST /admin-cancel-appointment`
- **Auth**: admin or hr JWT.

```ts
interface AdminCancelAppointmentRequest { appointmentId: string; reason: string; }
interface AdminCancelAppointmentResponse { ok: true; }
```

- **Why an Edge Function and not a plain RLS update.** Admin acting on
  someone else's appointment is a privileged cross-principal mutation
  (trigger #3 in the RLS-vs-Edge-Function rule) that must atomically
  produce an `admin_actions` row and notify both the client and the
  worker (trigger #4/#5) — none of which a bare `UPDATE` under an admin
  RLS override policy would guarantee happens together.
- **Business rules**: asserts `appointments.status in ('requested',
  'accepted', 'in_progress')` (cannot cancel a `completed`/`rated`
  appointment — dispute handling for completed work is a refund/payment
  dispute, not a cancellation, see `payments.status = 'disputed'`).
  Updates status to `cancelled` with `cancellation_reason = reason`,
  inserts `admin_actions` (`action='cancel_appointment'`), triggers
  `notify` to both parties.

### 1.13 `create-staff-account`

- **Route**: `POST /create-staff-account`
- **Auth**: admin JWT only (an existing admin provisions another admin/HR;
  the first admin/owner is seeded at project setup, not created here —
  `supabase-plan.md` §1, `system-architecture.md` §3).

```ts
interface CreateStaffAccountRequest {
  fullName: string;
  email: string;
  phone?: string;
  role: "admin" | "hr" | "owner";
}
interface CreateStaffAccountResponse { profileId: string; authUserId: string; }
```

- **Why an Edge Function.** Creating another principal's account is the same
  class of operation as `approve-worker`: it calls the **Auth Admin API**
  (a secret-bearing, service-role-only capability that cannot run from the
  browser), writes a `profiles` row with a privileged `role`, must produce
  an `admin_actions` audit row, and sends an invite — a multi-step
  cross-principal mutation. `system-architecture.md` §3 states admins create
  staff accounts, but no function backed it; this closes that gap.
- **Business rules**: caller must be `admin` (`403` otherwise; HR may **not**
  create staff in MVP — narrower than admin by design). Creates the
  `auth.users` row via Auth Admin API with an invite (password-setup link),
  inserts `profiles` (role as requested), inserts one `admin_actions`
  (`action='create_staff_account'`, `target_id=` new profile id), triggers
  `notify` (invite email/SMS). Atomic: if Auth create fails, no `profiles`
  row is left behind (`500`). **MVP alternative explicitly allowed**: if the
  team prefers, staff provisioning can be **Supabase-dashboard-only** for
  MVP (create the `auth.users` row by hand, admin sets `profiles.role`); in
  that case this function is deferred and the dashboard step is the
  documented path. Either way the capability is now accounted for rather
  than silently missing.

### 1.14 `suspend-worker`

- **Route**: `POST /suspend-worker`
- **Auth**: admin or hr JWT.

```ts
interface SuspendWorkerRequest { workerProfileId: string; reason: string; }
interface SuspendWorkerResponse { ok: true; }
```

- **Why an Edge Function and not a plain RLS update.** FR-14 suspend is a
  privileged cross-principal mutation that must atomically: set
  `worker_profiles.status = 'suspended'` + `suspended_reason` (which removes
  the worker from `worker_public_profiles` instantly, ADR-03/06),
  `profiles.is_active = false`, write one `admin_actions` row
  (`action='suspend_worker'`), and `notify` the worker (SMS-tier event per
  `business-layer-design.md` §4). A bare admin `UPDATE` under an override
  policy guarantees none of that happens together, and `profiles.is_active`
  is service-role-only writable anyway (§1.1 RLS).
- **Business rules**: `reason` required, min 10 chars (auditable, mirrors
  `reject-application`). Asserts current `status = 'published'` (`409` if
  already suspended/terminated). Reversible: a matching `unsuspend-worker`
  (same shape, `action='unsuspend_worker'`, `status → 'published'`,
  `is_active = true`) restores the worker — omitted here as an obvious
  mirror. In-flight `accepted`/`in_progress` appointments are **not**
  force-cancelled by this call (that is a separate admin decision via
  `admin-cancel-appointment` §1.11) — suspension only stops *new* discovery
  and bookings.

### 1.15 `terminate-worker`

- **Route**: `POST /terminate-worker`
- **Auth**: admin JWT only (terminate is heavier than suspend — HR may
  suspend, only admin may terminate, in MVP).

```ts
interface TerminateWorkerRequest { workerProfileId: string; reason: string; }
interface TerminateWorkerResponse { ok: true; }
```

- **Business rules**: same privileged/atomic shape as `suspend-worker` but
  terminal: `worker_profiles.status = 'terminated'`, `profiles.is_active =
  false`, `admin_actions` (`action='terminate_worker'`), `notify`
  (SMS-tier). `terminated` is a one-way state (the appointment/verification
  status guards forbid re-publishing a terminated profile; re-onboarding is
  a fresh application, mirroring the re-application stance in §2.1).
  Does **not** hard-delete the worker's rows — history (reviews, ledger,
  appointments) is preserved; PII scrubbing is a *separate*, explicitly
  requested `delete-user-data` (§1.9) action, not a side effect of
  termination.

### 1.16 phase-2 reserved routes (stubs — not built in MVP)

```ts
// POST /verify-cnic  — auth: admin/hr JWT
interface VerifyCnicRequest { applicationId: string; }
interface VerifyCnicResponse { result: "pass" | "fail" | "inconclusive"; nadraReference: string; }
// Writes a `verifications` row with method='verisys_api'. Same
// VerificationService.hasRequiredChecks() contract as the manual path —
// approve-worker does not change when this ships.

// POST /payment-webhook  — auth: gateway HMAC signature, not a user JWT
interface PaymentWebhookPayload { gatewayRef: string; status: string; amount: number; signature: string; }
// HMAC-verifies the aggregator (Safepay/PayFast) callback, updates
// payments.gateway_status/gateway_ref, triggers commission-calc unchanged.
```

---

## 2. direct PostgREST access patterns (no Edge Function needed)

These operations are plain `supabase-js` calls under RLS. Listed by table
so engineers can see at a glance what does **not** need a function.

| table | operation | who (RLS) | notes |
|---|---|---|---|
| `categories`, `subcategories`, `cities`, `city_areas`, `credentials` | `select` | anon + authenticated | admin-only `insert`/`update` also direct PostgREST (no secret involved) — FR-14. **Audit invariant**: category/subcategory CRUD fires the `trg_categories_audit`/`trg_subcategories_audit` triggers (`database-schema.md` §11.1) that auto-write an `admin_actions` row — so the write stays direct PostgREST *and* is audited, no Edge Function needed. `credentials` is the admin-curated recognized-certificate catalog the APP-25 recorder picks from. |
| `worker_public_profiles` (view) | `select` with filters | anon + authenticated | UC-04/05/06 directory + search; filters translate to `.eq()/.gte()/.lte()/.order()` chains |
| `worker_public_credentials` (view) | `select` by `worker_id` | anon + authenticated | APP-12 worker profile page: the per-credential trust lines (name + issuing body + date verified). Public-safe projection of catalog-backed, passed `verifications` (`database-schema.md` §4.2b) — never exposes note/verified_by/CNIC. UI groups rows by `credential_id`. |
| `reviews` (visible) | `select` | anon + authenticated | joined into worker profile page |
| `profiles` | `select` own row; `update` own row (column-restricted) | self | UC-13 partial (contact info) |
| `worker_profiles` + `worker_subcategories` + `worker_service_areas` + `availability_windows` | `select`/`update`/`insert`/`delete` own rows | worker (`id = auth.uid()`) | UC-13: bio, photo path (after upload to `profile-photos`), rate, areas, availability — all direct |
| `worker_applications`, `application_documents`, `verifications` | none from client | — | family c: no end-user policy at all; all writes go through `submit-worker-application`/admin flows. The admin verification recorder (APP-25) inserts `verifications` under the admin/hr policy and sets `credential_id` when `method='credential'` (picked from the `credentials` catalog) — public exposure is only ever via the `worker_public_credentials` view above, never this base table. |
| `appointments` | `insert` (client, `status='requested'`) | client | UC-07 request step |
| `appointments` | `update` (`status`, `accepted_*`, `rejection_reason`) | assigned worker only, column-scoped | UC-07 accept/reject — trigger still guards the state machine even though the transport is direct PostgREST |
| `appointments` | `select` | client or assigned worker | dashboards |
| `shift_events` | `insert` | worker on own accepted appointment; client for `cancelled_by_client` | UC-14 |
| `shift_events` | `select` | client or worker on that appointment | status timeline |
| `permanent_staff_requests` | `insert`/`select` own | client | UC-08 submission + dashboard |
| `permanent_staff_requests`, `permanent_staff_candidates` | `select`/`update` (status, proposals) | admin/hr | queue management |
| `permanent_staff_candidates` | `update` (`client_decision`) | client, own request's candidates only | UC-08 decision step |
| `special_job_applications` | `insert`/`select` own | client | UC-09 |
| `special_job_applications` | `update` (status, notes, matched_worker_id) | admin/hr | triage |
| `interviews` | `insert` (`status='requested'`) | client | UC-10 request step |
| `interviews` | `update` (`status='scheduled'`, `scheduled_start/end`) | worker (accepting a slot) | direct; the *room creation* that follows is a webhook-triggered function, not this call |
| `interviews` | `select` | client, worker, or admin on that interview | lobby/dashboard |
| `reviews` | `insert` (own completed appointment) | client | UC-11; `unique(appointment_id)` blocks double-submit |
| `reviews` | `update` (`moderation_status='flagged'`, own review's worker) | worker (flag only) | abuse reporting |
| `reviews` | `update` (`moderation_status`) | admin/hr | moderation — direct PostgREST, but `trg_reviews_audit` (`database-schema.md` §11.1) auto-writes an `admin_actions` row on every moderation-status change, satisfying the audit invariant without an Edge Function |
| `disputes` | `insert` (own appointment), `select` own | client or worker on that appointment | UC-07/UC-15; APP-18 `Dispute` action raises a case |
| `disputes` | `select` all; `update` (`status`, `assigned_admin`, `resolution_note`, `resolved_*`) | admin/hr | APP-27 `Intervene → resolution form`; resolving also writes an `admin_actions` row (via `emit_admin_action` or the intervene step) |
| `payments` | `insert` | worker (marks paid on own appointment) or admin (placement fee) | UC-15 step 1 — `commission-calc` fires only on the *later* confirm |
| `payments` | `update` (`status='confirmed'` or `'disputed'`) | client (own appointment's payment) | UC-15 step 2 |
| `payments`, `commission_ledger` | `select` | admin (all); worker (`select` own `commission_ledger` rows only) | ledger visibility |
| `notifications` | `select` own; `update(read_at)` own | self | bell UI; inserts are service-role only via `notify` |
| `consents` | `insert` (own subject_id) | self, at interview-recording-consent tap | direct — no secret involved, just a row insert; `interviews.recording_requested` flip can be a direct update too, gated by the same participant RLS as `interviews` |
| `admin_actions` | `select` | admin/hr/owner | audit review UI; all inserts come from Edge Functions, never direct |

**Public credential projection shape** (`worker_public_credentials` row, read
by APP-12 — the only public-safe view of a family-c `verifications` subset):

```ts
interface WorkerPublicCredential {
  workerId: string;         // worker_public_profiles.id
  credentialId: string;     // credentials.id — UI groups dated events by this
  credentialName: string;   // e.g. "Nursing Attendant Certificate"
  issuingBody: string;      // e.g. "Punjab Nurses Examination Board"
  verifiedOn: string;       // ISO date (timestamp coarsened to date)
}
// SearchDirectoryService.listWorkerCredentials(workerId): WorkerPublicCredential[]
// — a plain PostgREST select on the view; no Edge Function (no secret,
//   no cross-principal write). Never carries note/verifiedBy/nadraReference.
```

---

## 3. requirements coverage

| FR | covered by |
|---|---|
| FR-1 role-based auth + OTP | Supabase Auth, `send-auth-sms`, `profiles.role` + JWT claim (§1.7; `class-diagram.md` `Profile` hierarchy) |
| FR-2 application intake + uploads | `submit-worker-application` (§1.1), `application-docs` bucket |
| FR-3 verification audit trail | `verifications` (insert-only, `credential_id` names the certificate for credential-method checks), `credentials` catalog, `approve-worker`/`reject-application` (§1.2, §1.3) |
| FR-4 public directory/profiles | `worker_public_profiles` view + `worker_public_credentials` view (APP-12 credential trust lines), direct PostgREST (§2) |
| FR-5 search + filters | direct PostgREST query chains on the public view (§2, seq. diagram 4) |
| FR-6 appointment lifecycle + notifications | `appointments` state machine (direct update + trigger), `notify` (§1.6), seq. diagrams 5–7 |
| FR-7 permanent-staff lifecycle | `permanent_staff_requests`/`permanent_staff_candidates` direct access (§2), seq. diagram 8 |
| FR-8 special-job lifecycle | `special_job_applications` direct access (§2), seq. diagram 9 |
| FR-9 embedded video interviews, gated join | `create-interview-room` (§1.4), `issue-meeting-token` (§1.5), seq. diagram 10 |
| FR-10 ratings + moderation | `reviews` direct access + admin moderation (§2), `RatingService` (`class-diagram.md`) |
| FR-11 notifications (in-app/email/SMS) | `notify` (§1.6), `notifications` table, channel matrix in `business-layer-design.md` §4 |
| FR-12 payment recording + commission | `payments` direct writes, `commission-calc` (§1.8) |
| FR-13 GPS-stamped shift timeline | `shift_events` direct insert (§2), browser Geolocation API (client-side, no Edge Function) |
| FR-14 admin CRUD + suspend/terminate | `categories`/`subcategories` direct admin writes with audit triggers (§2, `database-schema.md` §11.1); `admin-cancel-appointment` (§1.11); `suspend-worker` (§1.14) / `terminate-worker` (§1.15) as privileged cross-principal Edge Functions; `create-staff-account` (§1.13) for admin/HR provisioning |
| FR-15 dashboards | direct PostgREST reads across owned rows (§2); no function needed, dashboards are read-only aggregations |
