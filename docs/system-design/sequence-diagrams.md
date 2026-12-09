# sequence diagrams — mehfooz ghar

Participants are named after real architecture components
(`docs/architecture/system-architecture.md`, `supabase-plan.md`), not
generic "System" boxes: the Next.js app, Supabase Auth, PostgREST (the
RLS-checked REST surface supabase-js talks to), specific Edge Functions,
Postgres, Storage, Daily.co, and the notification providers (Resend
email / local SMS gateway) fanned out through the `notify` Edge Function.

---

## 1. worker signup and application (UC-01)

```mermaid
sequenceDiagram
    actor App as Applicant (no account)
    participant Next as Next.js app
    participant TS as Cloudflare Turnstile
    participant EF as Edge Fn: submit-worker-application
    participant PG as Postgres (RLS)
    participant ST as Storage: application-docs
    participant Notify as Edge Fn: notify

    App->>Next: fill application form (personal data, CNIC #, subcategories, expected rate)
    Next->>TS: render challenge
    TS-->>Next: challenge token
    Next->>EF: POST /submit-worker-application {payload, turnstileToken}
    EF->>TS: verify token
    TS-->>EF: valid
    EF->>PG: insert worker_applications (status=pending_review)
    EF->>PG: insert worker_application_subcategories
    EF->>ST: issue signed upload URLs (cnic_front, cnic_back, selfie, certificates)
    EF-->>Next: {applicationId, uploadUrls}
    Next-->>App: show upload step
    App->>ST: PUT documents directly to signed URLs
    ST-->>PG: (metadata) insert application_documents rows via EF confirm call
    EF->>Notify: trigger receipt notification
    Notify-->>App: email/SMS "application received"
```

---

## 2. admin verification — approve (UC-12)

```mermaid
sequenceDiagram
    actor Admin as Admin/HR
    participant Next as Next.js app (/admin)
    participant PG as Postgres (RLS, admin policy)
    participant ST as Storage: application-docs
    participant EF1 as Edge Fn: approve-worker
    participant AU as Supabase Auth
    participant Notify as Edge Fn: notify

    Admin->>Next: open application queue
    Next->>PG: select worker_applications where status='pending_review'
    Admin->>Next: open one application
    Next->>ST: request short-TTL signed URLs for documents
    ST-->>Next: signed URLs (TTL <= 10 min)
    Admin->>Admin: review CNIC photos, selfie, certificates
    Admin->>Next: record manual NADRA e-Verisys result (pass)
    Next->>PG: insert verifications (method=manual_everisys, result=pass, verified_by=admin)
    Admin->>Next: record credential check (PNC etc., if healthcare) — pick from catalog (APP-25)
    Next->>PG: select credentials where (service_family='healthcare' or null) and is_active
    PG-->>Next: [Nursing Attendant Certificate — PNEB, PNC Registration — PNC, ...]
    Next->>PG: insert verifications (method=credential, result=pass, credential_id=<chosen>)
    Note over Admin,PG: credential_id is what later surfaces on the public profile\nvia worker_public_credentials (diagram 13); a pass with null credential_id\nis a valid audit row but stays private
    Note over Admin,PG: optional HR interview happens here (see diagram 10, context=hr_applicant)
    Admin->>Next: click "Approve"
    Next->>EF1: POST /approve-worker {applicationId}
    EF1->>PG: assert VerificationService.hasRequiredChecks(applicationId) = true
    EF1->>AU: create auth user (role=worker), send invite email/SMS
    AU-->>EF1: new user id
    EF1->>PG: insert profiles (id=new user id, role=worker)
    EF1->>PG: insert worker_profiles (status=unpublished→published)
    EF1->>PG: update worker_applications set status='approved'
    EF1->>PG: insert admin_actions (action='approve_worker')
    EF1->>Notify: trigger approval notification
    Notify-->>Admin: (n/a)
    Notify-->>AU: invite email/SMS to applicant's contact
    EF1-->>Next: 200 {workerProfileId}
```

---

## 3. admin verification — reject (UC-12)

```mermaid
sequenceDiagram
    actor Admin as Admin/HR
    participant Next as Next.js app (/admin)
    participant PG as Postgres (RLS, admin policy)
    participant EF as Edge Fn: reject-application
    participant Notify as Edge Fn: notify

    Admin->>Next: open application, record failing verification (e.g. CNIC mismatch)
    Next->>PG: insert verifications (method=manual_everisys, result=fail, note)
    Admin->>Next: click "Reject", enter rejection_reason
    Next->>EF: POST /reject-application {applicationId, reason}
    EF->>PG: update worker_applications set status='rejected', rejection_reason, reviewed_by, reviewed_at
    EF->>PG: insert admin_actions (action='reject_application')
    EF->>Notify: trigger rejection notification
    Notify-->>Admin: (n/a)
    Notify-->>PG: read applicant contact from worker_applications
    Note over EF,PG: no auth user, no profile, no worker_profiles row is ever created on this path
```

---

## 4. browse → search → filter workers (UC-04/UC-05/UC-06)

```mermaid
sequenceDiagram
    actor V as Visitor (anon)
    participant Next as Next.js app (SSR/ISR)
    participant PG as PostgREST (RLS: anon read)

    V->>Next: GET /categories
    Next->>PG: select * from categories order by display_order
    PG-->>Next: [Healthcare, Home & Office Staff]
    V->>Next: click "Healthcare"
    Next->>PG: select * from subcategories where category_id=...
    PG-->>Next: [ICU nurse, caregiver, physiotherapist, ...]
    V->>Next: click "caregiver"
    Next->>PG: select * from worker_public_profiles where subcategory via worker_subcategories
    PG-->>Next: rows (status='published' only, view-filtered)
    Next-->>V: render worker directory (photo, name, verified badge, rating, city, rate)
    V->>Next: apply filters (city, gender, rate range, experience, rating, availability)
    Next->>PG: select ... where city_id=... and gender=... and rate between ... order by rating_avg desc
    PG-->>Next: filtered rows
    Next-->>V: updated list
    Note over PG: query goes only through worker_public_profiles —\nno CNIC, phone, or address ever leaves Postgres
```

---

## 5. book an appointment — temporary/hourly (UC-07)

```mermaid
sequenceDiagram
    actor C as Client
    participant Next as Next.js app
    participant PG as PostgREST (RLS: client owns row)
    participant Notify as Edge Fn: notify (DB webhook)
    actor W as Worker

    C->>Next: select worker, enter patient/service details, requested date + window
    Next->>PG: insert appointments (status='requested', client_id=auth.uid())
    PG-->>Next: 201 {appointmentId}
    PG-->>Notify: webhook: appointments insert (status='requested')
    Notify->>Notify: resolve recipient = worker
    Notify->>PG: insert notifications (recipient=worker, type='appointment_requested')
    Notify-->>W: email/SMS "new booking request"
    Next-->>C: booking pending confirmation
    Note over C,W: see diagrams 6 and 7 for the accept/reject branches
```

---

## 6. worker accepts an appointment (UC-07, accept branch)

```mermaid
sequenceDiagram
    actor W as Worker
    participant Next as Next.js app
    participant PG as PostgREST (RLS: assigned worker only)
    participant Trig as Postgres trigger: appointment_status_guard
    participant Notify as Edge Fn: notify (DB webhook)
    actor C as Client

    W->>Next: open request, choose concrete accepted_start/accepted_end within requested window
    Next->>PG: update appointments set status='accepted', accepted_start=..., accepted_end=... where id=... and worker_id=auth.uid()
    PG->>Trig: BEFORE UPDATE check
    Trig->>Trig: assert current status='requested' (else raise exception)
    Trig->>Trig: assert no overlapping accepted/in_progress appointment for this worker (exclusion constraint)
    Trig-->>PG: allow
    PG-->>Next: 200 updated row
    PG-->>Notify: webhook: appointments update (status='accepted')
    Notify->>PG: insert notifications (recipient=client, type='appointment_accepted')
    Notify-->>C: email/SMS "your booking was accepted"
    Next-->>W: confirmation
```

---

## 7. worker rejects an appointment (UC-07, reject branch)

```mermaid
sequenceDiagram
    actor W as Worker
    participant Next as Next.js app
    participant PG as PostgREST (RLS: assigned worker only)
    participant Trig as Postgres trigger: appointment_status_guard
    participant Notify as Edge Fn: notify (DB webhook)
    actor C as Client

    W->>Next: open request, click "decline", optional reason
    Next->>PG: update appointments set status='rejected', rejection_reason=... where id=... and worker_id=auth.uid()
    PG->>Trig: BEFORE UPDATE check
    Trig->>Trig: assert current status='requested' (terminal from here)
    Trig-->>PG: allow
    PG-->>Next: 200 updated row
    PG-->>Notify: webhook: appointments update (status='rejected')
    Notify->>PG: insert notifications (recipient=client, type='appointment_rejected')
    Notify-->>C: email/SMS "worker unavailable — browse other workers"
    Next-->>W: confirmation
```

---

## 8. request a permanent staff member (UC-08)

```mermaid
sequenceDiagram
    actor C as Client
    participant Next as Next.js app
    participant PG as PostgREST (RLS: client owns row) / admin policy
    participant Notify as Edge Fn: notify
    actor Admin as Admin/HR

    C->>Next: fill permanent staff request (category, requirements, salary range, start date)
    Next->>PG: insert permanent_staff_requests (status='submitted')
    PG-->>Notify: webhook: new request
    Notify-->>Admin: in-app + email "new permanent request"
    Admin->>Next: open admin queue
    Next->>PG: update permanent_staff_requests set status='under_review'
    Admin->>Next: shortlist worker(s)
    Next->>PG: insert permanent_staff_candidates (request_id, worker_id, proposed_by=admin)
    Next->>PG: update permanent_staff_requests set status='candidates_proposed'
    PG-->>Notify: webhook
    Notify-->>C: "candidates proposed, review them"
    C->>Next: mark candidate 'interested'
    Next->>PG: update permanent_staff_candidates set client_decision='interested'
    Note over C,Admin: interview scheduling reuses diagram 10 (context=permanent_request)
    Admin->>Next: confirm placement after successful interview
    Next->>PG: update permanent_staff_requests set status='placed'
    PG-->>Notify: webhook
    Notify-->>C: "placement confirmed"
    Notify-->>W: worker notified via same fan-out (recipient resolved from candidate)
```

---

## 9. special job application (UC-09)

```mermaid
sequenceDiagram
    actor C as Client
    participant Next as Next.js app
    participant PG as PostgREST (RLS: client owns row) / admin policy
    participant Notify as Edge Fn: notify
    actor Admin as Admin/HR

    C->>Next: submit special job (title, description, budget range)
    Next->>PG: insert special_job_applications (status='submitted')
    PG-->>Notify: webhook
    Notify-->>Admin: "new special job request"
    Admin->>Next: open admin queue, triage
    Next->>PG: update special_job_applications set status='triaged', admin_notes=...
    Admin->>Admin: identify a suitable worker off-list (manual matching)
    Admin->>Next: record match
    Next->>PG: update special_job_applications set status='matched', matched_worker_id=...
    PG-->>Notify: webhook
    Notify-->>C: "we found a match, admin will follow up"
    Note over Admin,PG: if no match found within triage window, admin closes it
    Admin->>Next: close (no match)
    Next->>PG: update special_job_applications set status='closed'
```

---

## 10. schedule and join a video interview (UC-10)

```mermaid
sequenceDiagram
    actor C as Client
    actor W as Worker
    participant Next as Next.js app
    participant PG as Postgres
    participant CR as Edge Fn: create-interview-room
    participant TK as Edge Fn: issue-meeting-token
    participant D as Daily.co
    participant Notify as Edge Fn: notify

    C->>Next: request interview with worker (standalone, or context=permanent_request)
    Next->>PG: insert interviews (status='requested', client_id, worker_id, context)
    PG-->>Notify: webhook
    Notify-->>W: "interview requested, propose a slot"
    W->>Next: accept a slot
    Next->>PG: update interviews set status='scheduled', scheduled_start=..., scheduled_end=...
    PG-->>CR: DB webhook on status→scheduled
    CR->>D: POST /rooms (private, exp=slot end+30min, max_participants=3, prejoin lobby on)
    D-->>CR: {room_name, room_url}
    CR->>PG: update interviews set daily_room_name, daily_room_url
    CR-->>Notify: (indirect) status change also notifies both parties of confirmed slot
    Notify-->>C: "interview confirmed" / Notify-->>W: "interview confirmed"

    Note over C,W: at scheduled_start, both open the in-app interview page
    C->>TK: POST /issue-meeting-token {interviewId}
    TK->>PG: assert caller (JWT) is client_id, worker_id, or admin on this interview
    PG-->>TK: authorized
    TK->>D: mint meeting token (identity, expiry)
    D-->>TK: token
    TK-->>C: token
    C->>D: join Daily Prebuilt iframe with token
    W->>TK: same token request
    TK-->>W: token
    W->>D: join

    opt both parties want to record
        C->>D: tap "request recording"
        D-->>W: prompt consent
        W->>D: tap consent
        Next->>PG: insert consents (subject=client, scope=recording, reference=interview) x2
        D->>D: start cloud recording (indicator visible to both)
    end

    D-->>PG: room expiry / explicit end
    Next->>PG: update interviews set status='completed', completed_at=now()
```

Failure fallback (ADR-07): if `create-interview-room` fails, admin pastes
an external link into `interviews.meeting_url`; the interview page renders
a plain "join external call" link instead of steps `TK`→`D` above.

---

## 11. submit a rating after shift completion (UC-11, UC-14 tail)

```mermaid
sequenceDiagram
    actor W as Worker
    actor C as Client
    participant Next as Next.js app
    participant PG as Postgres (RLS)
    participant Trig as trigger: recompute_worker_rating
    participant Notify as Edge Fn: notify

    W->>Next: tap "checked out"
    Next->>PG: insert shift_events (event_type='checked_out', lat, lng)
    Next->>PG: update appointments set status='completed'
    PG-->>Notify: webhook: appointments status='completed'
    Notify-->>C: "shift complete — rate your worker"
    C->>Next: open rating form, choose 1-5 stars, write review
    Next->>PG: insert reviews (appointment_id, client_id, worker_id, rating, review_text)
    Next->>PG: update appointments set status='rated'
    PG->>Trig: AFTER INSERT/UPDATE on reviews (moderation_status='visible')
    Trig->>PG: update worker_profiles set rating_avg=avg(...), rating_count=count(...)
    PG-->>Notify: webhook: new review
    Notify-->>W: "you received a new review"

    opt worker flags an abusive review
        W->>Next: tap "flag review", reason
        Next->>PG: update reviews set moderation_status='flagged', flagged_by, flagged_reason
        PG-->>Notify: webhook
        Notify-->>Admin: "review flagged for moderation"
        actor Admin as Admin/HR
        Admin->>Next: review, decide
        Next->>PG: update reviews set moderation_status='hidden'|'visible', moderated_by
        Trig->>PG: recompute aggregate (hidden reviews excluded)
    end
```

---

## 12. admin generates/oversees an appointment (original UC 4.7.10)

Covers the admin-side operational view of the appointment lifecycle: the
report's "admin generates appointment" use case is reinterpreted (per
`docs/requirements.md` corrections) as **admin oversight of the queue**,
not admin creating bookings on a client's behalf — admin does not have an
insert policy on `appointments` for that reason (family b: "either party
never inserts for the other," `supabase-plan.md` §2). What admin *can* do
is monitor, intervene on disputes, and force-cancel with an audited
reason.

```mermaid
sequenceDiagram
    actor Admin as Admin/HR
    participant Next as Next.js app (/admin)
    participant PG as Postgres (RLS: admin override policy)
    participant EF as Edge Fn: admin-cancel-appointment
    participant Notify as Edge Fn: notify

    Client->>Next: on appointment detail, click "Dispute", pick reason_type + describe (APP-18)
    Next->>PG: insert disputes (appointment_id, raised_by=client, reason_type, status='open')
    Note over PG: if payment-scoped, payments.status also set to 'disputed'
    Admin->>Next: open dispute queue (status='open'/'under_review')
    Next->>PG: select disputes join appointments (admin RLS: full read)
    PG-->>Next: open cases
    Admin->>Next: open one case; review shift timeline
    Next->>PG: select shift_events where appointment_id=...
    PG-->>Next: timeline (on_my_way/arrived/checked_out or absence thereof)
    Admin->>Next: assign to self, set status='under_review'
    Next->>PG: update disputes set assigned_admin=admin, status='under_review'
    Admin->>Admin: adjudicate (APP-27 resolution form)
    alt admin force-cancels the booking
        Admin->>Next: click "cancel on behalf of platform", enter reason
        Next->>EF: POST /admin-cancel-appointment {appointmentId, reason}
        EF->>PG: assert status in ('requested','accepted','in_progress')
        EF->>PG: update appointments set status='cancelled', cancellation_reason=reason
        EF->>PG: insert admin_actions (action='cancel_appointment', target_type='appointment')
        EF->>Notify: trigger
        Notify-->>Client: "your booking was cancelled by support"
        Notify-->>Worker: "this booking was cancelled by support"
    else admin resolves without cancelling
        Admin->>Next: enter resolution_note, mark resolved/rejected
        Next->>PG: update disputes set status='resolved', resolution_note, resolved_by, resolved_at
        Note over PG: trg emits admin_actions (action='resolve_dispute', target='dispute')
    end
```

**Why this is an Edge Function, not a plain RLS update.** Admin cancelling
someone else's appointment is a privileged, cross-principal mutation
(rule 3 in `system-architecture.md` §4) that must always produce an
`admin_actions` row and a dual notification — exactly the "multi-step
invariant" pattern that pushes a flow off PostgREST and into an Edge
Function, even though a same-party cancellation (client cancelling their
own request) stays a plain RLS-checked update.

---

## 13. view a worker's public profile with verified credentials (UC-05 detail, APP-12)

The detail page a client lands on from the directory (diagram 4). Every
read is a plain anon PostgREST select against a **view or a
whitelist-filtered table** — the page never touches a family-c base table,
so CNIC, the admin verifier's identity, the audit note, and the raw
application stay in Postgres. The credential trust lines are the new piece:
they come from `worker_public_credentials`, the public-safe projection of
catalog-backed, passed `verifications` (`database-schema.md` §4.2b).

```mermaid
sequenceDiagram
    actor V as Visitor (anon or client)
    participant Next as Next.js app (SSR/ISR)
    participant PG as PostgREST (RLS: anon read via views)

    V->>Next: open /workers/{workerId} (APP-12)
    Next->>PG: select * from worker_public_profiles where id = {workerId}
    PG-->>Next: {display_name, photo, bio, rate, rating_avg, city, verified=true}
    Next->>PG: select * from worker_public_credentials where worker_id = {workerId}
    Note over PG: view filters method='credential' and result='pass'\nand credential_id is not null and status='published'\nand joins the credentials catalog for name + issuing_body
    PG-->>Next: [{credentialName, issuingBody, verifiedOn}, ...] (0..n dated events)
    Next->>PG: select rating, review_text, tags, created_at from reviews\nwhere worker_id = {workerId} and moderation_status = 'visible'
    PG-->>Next: visible reviews
    Next->>Next: group credential rows by credential_id\n(one trust line per credential, its dated events beneath)
    Next-->>V: render profile: header + verified credential lines + reviews
    Note over PG,Next: nothing sensitive leaves Postgres — no note,\nverified_by, nadra_reference, documents_checked, CNIC, phone, address
```

If the worker is later suspended/terminated (`worker_profiles.status !=
'published'`), all three reads return nothing for that id on the very next
request — the same instant-removal property `worker_public_profiles` gives
the directory, now extended to the credential lines.
