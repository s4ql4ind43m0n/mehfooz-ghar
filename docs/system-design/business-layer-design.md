# business layer design — mehfooz ghar

Where does each rule live? This document is the decision record for that
question, plus the two core state machines and the commission
computation. Companion to `interface-design.md` (which surface each rule
is invoked through) and `class-diagram.md` (which service owns it).

---

## 1. where rules live: postgres vs edge function vs client

**Principle**: push a rule as close to the data as constraints/triggers
allow (cheapest to guarantee, impossible to bypass by a new client);
escalate to an Edge Function only when the rule needs a secret, spans
multiple tables/principals atomically, or needs to call an external
service; keep client-side validation as UX-only — it is never the
enforcement point, only the first, friendliest error message.

| rule | lives in | why here, not elsewhere |
|---|---|---|
| Appointment status can only move along the allowed graph (§2) | Postgres trigger (`appointment_status_guard`) | Must hold even if a future admin tool or a bug bypasses the Next.js UI — a `CHECK`/trigger is the only place that's unconditionally true. |
| Worker cannot be double-booked (overlapping `accepted`/`in_progress` windows) | Postgres exclusion constraint on `appointments(worker_id, tstzrange(accepted_start, accepted_end))` where `status in ('accepted','in_progress')`, **plus** a pre-check in `BookingService.assertNoDoubleBooking` | Constraint is the ground truth (race-condition-proof); the service pre-check exists only so the UI can show "that slot just got taken" instead of a raw Postgres exclusion-violation error. |
| Rejected applicant has no account created | Absence of any code path — `reject-application` never calls Auth Admin API | Enforced by *not building* the capability, the strongest guarantee. |
| Approval requires required verification checks to have passed | Edge Function (`approve-worker`) assertion against `verifications` rows | Spans a variable-length rule (which methods are "required" depends on `desired_service_family`) that is business logic, not a single-row constraint — belongs in code, but in the trusted (service-role) Edge Function, not the browser. |
| `verifications`, `consents`, `admin_actions` are fully append-only; `commission_ledger` amount/link columns are immutable while its `invoiced`/`collected` collection-flags stay updatable | Postgres triggers: blanket reject `UPDATE`/`DELETE` for the first three; a **column-scoped guard** (`guard_ledger_columns`) on `commission_ledger` | Must hold even against `service_role` (the strongest actor) — only a DB-level trigger can guarantee that. The ledger guard is column-scoped because the *accounting facts* must be immutable (corrections are reversal rows) but the *collection workflow* (posted → invoiced → collected, §5) is legitimately stateful. |
| One review per completed appointment | Postgres `unique(appointment_id)` on `reviews` | Single-row/single-table invariant — a plain constraint is sufficient and cheapest. |
| Every privileged admin mutation leaves an `admin_actions` row | **Split by stakes**: low-stakes admin-only direct writes (review moderation, category/subcategory/commission-rate CRUD) get a Postgres `AFTER` trigger that emits the audit row (`emit_admin_action`, `database-schema.md` §11.1); cross-principal, secret-bearing, notify-fanning actions (approve/reject application, suspend/terminate worker, cancel another party's appointment, create staff account) are Edge Functions that write the audit row as one step | The invariant must hold for *both* kinds of admin write. Forcing a function around a trivial category rename purely to log it is boilerplate; a trigger makes the audit **unbypassable** at the DB. But suspend/terminate/approve genuinely need a function anyway (Auth Admin API, cross-principal `is_active` writes, notify) — so their audit row lives inside that function. This resolves the earlier gap where moderation/CRUD were direct PostgREST with *no* audit row. |
| CNIC format, phone format, age >= 18, required-field presence on application intake | Client-side (form validation) **and** re-validated in `submit-worker-application` | Client-side for instant feedback; server-side because the client is untrusted (anon caller, no auth to lean on) — this is the one place client validation is mirrored server-side rather than left to Postgres, since format rules aren't natural SQL constraints and the anon-caller Edge Function is already the trust boundary. |
| Commission percentage applied to a payment | Edge Function (`commission-calc`) reading `commission_rates` | Needs to resolve "what rate applies to this service family right now," a small lookup + arithmetic step tied to an external trigger (payment confirmed) — a trigger *could* do this in pure SQL, but keeping it in a function keeps the rate-resolution logic testable and consistent with how `verify-cnic`/`payment-webhook` will plug into the same ledger later. |
| Interview join is gated to the two participants + admin | Edge Function (`issue-meeting-token`) checking Postgres, then calling Daily | The gate check (RLS-shaped) could be a `SELECT` policy, but minting the actual Daily token requires the Daily secret, so the whole operation is a function; the participant check is re-verified there rather than trusted from a prior RLS read. |
| Notification fan-out (who + which channels) | Edge Function (`notify`), triggered by DB webhooks | Multi-recipient, multi-channel side effects with external secrets (Resend, SMS) — never a client concern, and a trigger-only approach can't call HTTP APIs directly in this stack. |
| A dispute has a queryable case record (queue, assignee, outcome), not just a payment flag | `disputes` table (`database-schema.md` §9.1b) for the case + `payments.status='disputed'` as the money-side signal + an `admin_actions` row logging the resolution act | The resolution form (APP-27) needs a mutable, listable case entity — `admin_actions` is an immutable generic log (wrong shape for a queue), and `payments.dispute_reason` can't hold assignee/outcome or cover non-payment complaints (no-show, safety). Three homes, each doing what it's good at. |
| Public directory never exposes CNIC/phone/address | Postgres view (`worker_public_profiles`) column whitelist | A view is a stronger guarantee than "the API layer remembers not to select those columns" — new client code literally cannot select what the view doesn't expose. |
| Public worker profile (APP-12) shows a worker's *passed, catalog-backed* credential checks (name + issuing body + date verified) and nothing else from the vetting record | Postgres view (`worker_public_credentials`, `database-schema.md` §4.2b) column whitelist + row filter (`method='credential' and result='pass' and credential_id is not null and status='published'`); the name/issuer come from the `credentials` catalog, not free text | Same view-as-boundary argument as `worker_public_profiles`: family-c `verifications` has *no* end-user policy, so this view is the one sanctioned, whitelisted hole — it surfaces a positive trust claim while the audit `note`, `verified_by`, `nadra_reference`, and any CNIC/application linkage stay unreachable. Sourcing the name/issuer from a catalog (not a free-text column) keeps the publicly-displayed issuing body a controlled vocabulary, so the trust surface reads consistently across the directory. A credential pass with a null `credential_id` never surfaces — public exposure is opt-in via an explicit catalog link, not the default. |
| Rate limiting / spam protection on the public application form | Edge Function + Cloudflare Turnstile (not Postgres) | Abuse prevention is a perimeter concern, ahead of any DB write. |
| GPS coordinates only captured via the browser Geolocation API, never background-tracked | Client-side only (no server enforcement possible or desired in MVP) | MVP explicitly excludes background location (P2-2); the app simply never requests background permission — this is a product-scope boundary, not a data-integrity rule. |

---

## 2. appointment lifecycle state machine

```mermaid
stateDiagram-v2
    [*] --> requested: client books (insert, RLS)
    requested --> accepted: worker accepts slot (RLS update + trigger)
    requested --> rejected: worker declines (RLS update + trigger)
    requested --> cancelled: client cancels before response (RLS update)\nor admin force-cancels (admin-cancel-appointment)
    accepted --> cancelled: either party cancels before shift start\n(client: RLS update; admin: admin-cancel-appointment)
    accepted --> in_progress: worker checks in\n(shift_events: on_my_way/arrived -> appointments.status update)
    in_progress --> completed: worker checks out\n(shift_events: checked_out -> appointments.status update)
    completed --> rated: client submits review (reviews insert)
    rejected --> [*]
    cancelled --> [*]
    rated --> [*]

    note right of accepted
        exclusion constraint: no two accepted/in_progress
        appointments for the same worker with overlapping
        [accepted_start, accepted_end)
    end note

    note right of completed
        completed is reachable without a review
        (rated is optional-terminal, not mandatory —
        a client who never rates still has a valid
        completed booking for payment/ledger purposes)
    end note
```

**Trigger enforcement (`appointment_status_guard`)**: a `BEFORE UPDATE`
trigger on `appointments` rejects any transition not in the edge list
above, regardless of caller (worker, client, or admin function). The
allowed-transition table it encodes:

| from | to | who may trigger it |
|---|---|---|
| `requested` | `accepted` | worker (own row) |
| `requested` | `rejected` | worker (own row) |
| `requested` | `cancelled` | client (own row) or admin (`admin-cancel-appointment`) |
| `accepted` | `cancelled` | client, worker, or admin |
| `accepted` | `in_progress` | worker (via `shift_events` insert of `on_my_way`/`arrived`, service logic sets status) |
| `in_progress` | `completed` | worker (via `shift_events` insert of `checked_out`) |
| `completed` | `rated` | client (via `reviews` insert) |

Any other transition (e.g. `rejected → accepted`, `completed →
in_progress`) raises an exception; the Edge Function / PostgREST call
surfaces this as a `409 Conflict` to the UI.

---

## 3. verification / application workflow state machine

```mermaid
stateDiagram-v2
    [*] --> pending_review: submit-worker-application
    pending_review --> in_review: admin opens application\n(first verifications row inserted)
    in_review --> in_review: additional verifications rows\n(manual_everisys, sms_8009, credential, hr_interview, ...)
    in_review --> approved: approve-worker\n(requires: required checks all passed)
    in_review --> rejected: reject-application\n(reason required)
    pending_review --> rejected: reject-application\n(can reject without opening review, e.g. duplicate/spam)
    approved --> [*]
    rejected --> [*]

    note right of approved
        side effects (approve-worker, atomic):
        - auth.users row created
        - profiles row created (role=worker)
        - worker_profiles row created
        - admin_actions row inserted
        - notification sent
    end note

    note right of rejected
        no account is ever created on this path,
        at any prior state
    end note
```

**"Required checks" gate** (evaluated by `VerificationService.hasRequiredChecks`
inside `approve-worker`, not a DB constraint, since it's a business rule
over a *set* of rows):

- Always required: at least one `verifications` row with
  `method in ('manual_everisys','sms_8009','verisys_api')` and
  `result = 'pass'` (the NADRA identity-check family — two admin-run manual
  channels in MVP, the API in phase 2; all three count equally toward the
  gate, so the gate is unchanged in shape when the API ships).
- Additionally required when `worker_applications.desired_service_family =
  'healthcare'`: at least one `verifications` row with
  `method = 'credential'` and `result = 'pass'` (PNC/council registration
  etc., per `feasibility-analysis.md` §3's operational note that
  credential checks matter more than CNIC for healthcare workers).
- HR interview (`method = 'hr_interview'`) is recorded when it happens but
  is **not** a hard gate in MVP — the brief and requirements treat it as
  part of the vetting checklist admin follows operationally, not a
  schema-enforced blocker; this is a deliberate MVP simplification flagged
  here so a future tightening (make it mandatory) is a one-line change to
  `hasRequiredChecks`, not a schema migration.
- Re-application after rejection: a new `worker_applications` row (not a
  status reset on the old one — `status` transitions above are one-way
  once terminal), so the applicant's rejection history remains visible on
  the old row while a fresh review starts clean.

---

## 4. notification matrix (event × recipient × channel)

FR-11: in-app always; email as the default secondary channel; SMS
reserved for booking-critical events (per `integrations.md` §3, most
Pakistani workers respond to SMS/WhatsApp over email).

| event | recipient(s) | in_app | email | sms |
|---|---|---|---|---|
| application received | applicant (contact info, no account) | – | yes | yes |
| application approved | applicant → new worker | – | yes | yes |
| application rejected | applicant | – | yes | no |
| appointment requested | worker | yes | yes | yes |
| appointment accepted | client | yes | yes | yes |
| appointment rejected | client | yes | yes | no |
| appointment cancelled (by client/worker/admin) | the other party | yes | yes | yes |
| shift status change (on_my_way/arrived/checked_out) | client | yes | no | no |
| interview requested | worker | yes | yes | no |
| interview scheduled (room ready) | client + worker | yes | yes | yes |
| new review received | worker | yes | yes | no |
| review flagged | admin/hr | yes | yes | no |
| permanent request status change | client | yes | yes | no |
| candidates proposed | client | yes | yes | no |
| special job matched | client | yes | yes | no |
| payment marked (awaiting confirmation) | client | yes | yes | no |
| payment confirmed | worker | yes | no | no |
| payment disputed | admin | yes | yes | no |
| worker suspended/terminated | worker | yes | yes | yes |

SMS is reserved for events that block progress if missed (a new booking
request a worker hasn't seen; an accept/cancellation that changes a
client's plans for their patient) — everything else defaults to
in-app + email, keeping SMS spend controlled per the cost table in
`integrations.md`.

---

## 5. commission / payment ledger computation

**Inputs**: a confirmed `payments` row (`amount`, and its scope —
`appointment_id` or `permanent_request_id`) and the currently-effective
`commission_rates` row for the resolved `(service_family, rate_type)`.

**Resolution steps** (`commission-calc` Edge Function, triggered on
`payments.status → confirmed`):

1. Resolve `service_family`:
   - appointment-scoped payment → `appointments.subcategory_id →
     subcategories.category_id → categories.family`
   - placement-scoped payment → `permanent_staff_requests.subcategory_id
     → ... → categories.family`
2. Resolve `rate_type`: `'hourly_booking'` for appointment-scoped,
   `'placement_fee'` for permanent-request-scoped.
3. Look up `commission_rates` where `service_family` and `rate_type`
   match and `effective_from <= now() < coalesce(effective_to,
   'infinity')` — exactly one row should match (a `unique` partial index
   on `(service_family, rate_type)` where `effective_to is null` prevents
   two simultaneously-open rates).
4. Compute:
   ```
   commission_amount = round(payment.amount * rate.percentage / 100, 2)
   net_to_worker      = payment.amount - commission_amount
   ```
5. Insert one `commission_ledger` row (`gross_amount`, `commission_amount`,
   `net_to_worker`, `commission_rate_id`, `invoiced = false`).
6. Idempotency: before inserting, check no `commission_ledger` row already
   references this `payment_id` (webhook redelivery guard).

**Invoicing and collection** (operational, not automated in MVP): the
commission owed on a cash/transfer booking is chased in two admin steps,
matching APP-28's `Mark invoiced` / `Mark collected` actions and its
Invoiced / Paid / Overdue chip:
1. `invoiced` — admin has billed the worker (`update commission_ledger set
   invoiced = true, invoiced_at = now() where id = any($ids)`).
2. `collected` — the commission was actually received (`... set collected =
   true, collected_at = now() ...`).
Both are plain admin-RLS PostgREST updates (same-shape bulk status flips,
no external side effect), permitted by the column-scoped `guard_ledger_columns`
trigger (§1) which blocks amount edits but allows these flags. **"Overdue"
is derived, never stored**: `invoiced = true and collected = false and
invoiced_at < now() - interval '14 days'` (net terms), computed in the
admin ledger view.

**Corrections**: never `UPDATE` a posted `commission_ledger` row (§1's
append-only rule). A correction is a new row referencing the same
`payment_id` with a negative `commission_amount` (and offsetting
`net_to_worker`), so `sum(commission_amount) for a payment_id` always
reflects the true net commission while every individual entry — including
mistakes and their fixes — remains visible for audit (owner NFR:
read-only oversight; trust/auditability NFR).

**Phase-2 change (P2-3, no rework)**: when a payment gateway ships,
`payment-webhook` writes the same `payments.status = 'confirmed'`
transition (via `gateway`/`gateway_ref`/`gateway_status` columns instead
of a worker's manual "mark paid"), and `commission-calc` fires
identically — the ledger computation above does not change; only how
`payments.status` reaches `confirmed` changes.
