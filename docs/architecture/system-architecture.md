# system architecture — mehfooz ghar

Companion to `tech-stack-decision.md` (why), `supabase-plan.md` (Supabase
detail), `integrations.md` (third parties). Table names below reference the
schema owned by the System Design agent
(`docs/system-design/database-schema.md` is the source of truth for DDL;
names here are indicative).

---

## 1. system context

```mermaid
flowchart TB
    client["Client\n(patient family / hirer)"]
    worker["Worker — Muhafiz\n(nurse, attendant, housekeeper...)"]
    applicant["Applicant\n(no account yet)"]
    admin["Admin / HR\n(vetting, queues, moderation)"]
    owner["Owner\n(read-only analytics)"]

    mg["Mehfooz Ghar platform\n(marketing site + web app + Supabase)"]

    daily["Daily.co\n(embedded video rooms)"]
    email["Resend\n(transactional email)"]
    sms["Local SMS gateway\n(OTP + booking alerts)"]
    nadra["NADRA e-Verisys\n(manual check MVP / API phase 2)"]
    payrails["Payment rails\n(cash & bank transfer MVP /\nSafepay-PayFast phase 2)"]

    client -->|browse, book, interview, rate, confirm payment| mg
    worker -->|profile, accept/reject, shift status, mark paid| mg
    applicant -->|application form + documents| mg
    admin -->|review, verify, approve, moderate| mg
    owner -->|dashboards| mg

    mg -->|create rooms, mint tokens| daily
    mg -->|send email| email
    mg -->|send OTP / alerts| sms
    admin -.->|manual CNIC check| nadra
    client -.->|pays worker off-platform, recorded on-platform| payrails
```

## 2. container diagram

```mermaid
flowchart TB
    subgraph browsers["User browsers (mobile-first web)"]
        b1["Visitor"]
        b2["Client / Worker / Admin"]
    end

    subgraph webflow["Webflow — mehfoozghar.pk"]
        wf["Marketing & content pages\nhome, about, how-it-works,\ntrust-and-safety, pricing, blog"]
    end

    subgraph vercel["Vercel — app.mehfoozghar.pk"]
        next["Next.js app (TS + Tailwind)\n- public directory & profiles (SSR/ISR)\n- signup/login, dashboards\n- booking, interviews (Daily embed)\n- admin/HR panel (/admin)"]
    end

    subgraph supabase["Supabase — ap-southeast-1 (Singapore)"]
        auth["Auth\nemail/phone+password, OTP,\ncustom role claim hook"]
        pg["Postgres + RLS\nall entities, policies,\naudit triggers"]
        storage["Storage\napplication-docs (private)\nprofile-photos (public)\npayment-proofs (private)"]
        edge["Edge Functions\nsubmit-worker-application, approve-worker,\ncreate-interview-room, issue-meeting-token,\nnotify, send-auth-sms, commission-calc, ..."]
        rt["Realtime\nnotifications, appointment status"]
    end

    daily["Daily.co REST API"]
    resend["Resend API"]
    smsgw["SMS gateway API"]
    turnstile["Cloudflare Turnstile"]

    b1 --> wf
    wf -->|CTAs deep-link| next
    b1 --> next
    b2 --> next

    next -->|supabase-js: RLS-scoped CRUD| pg
    next -->|session| auth
    next -->|signed URLs| storage
    next -->|subscribe| rt
    next -->|privileged calls| edge

    edge --> pg
    edge --> storage
    edge --> daily
    edge --> resend
    edge --> smsgw
    next -.->|form challenge| turnstile
    edge -.->|verify challenge token| turnstile
```

### the low-code / custom boundary

| surface | host | auth | data |
|---|---|---|---|
| home, about, how-it-works, trust-and-safety, pricing, blog, contact | Webflow (`mehfoozghar.pk`) | none (anonymous) | Webflow CMS only; optional nightly "featured muhafiz" collection synced by an Edge Function |
| worker directory, public worker profiles | Next.js (`app.mehfoozghar.pk/muhafiz/...`) | public read, no login | Supabase via SSR/ISR, RLS-limited public view |
| signup/login, client & worker dashboards, booking, permanent/special requests, interviews, ratings, payments, notifications | Next.js | Supabase Auth session | Supabase (RLS) + Edge Functions |
| admin/HR panel (applications, verifications, queues, workers, reviews, ledger) | Next.js (`/admin` route group) | Supabase Auth, role-gated | Supabase (RLS admin policies) + Edge Functions |

Session state never crosses to Webflow; the marketing site is stateless
(ADR-04).

## 3. auth model

- **Supabase Auth** with email/phone + password; OTP verification on
  signup (email link or SMS OTP through the `send-auth-sms` hook).
- **Roles**: `client`, `worker`, `admin`, `hr`, `owner`, stored on
  `profiles.role`, injected into the JWT as `user_role` by a Custom Access
  Token hook. RLS policies read the claim; no client-supplied role is ever
  trusted.
- **Clients** self-register (UC-02). **Workers never self-register**: an
  account exists only after admin approval (UC-01/UC-12), created by the
  `approve-worker` Edge Function via the Auth admin API (invite email/SMS
  with credential setup).
- **Admin/HR** accounts are created by an existing admin (seeded owner
  account bootstraps). HR shares the admin permission surface in MVP with
  a distinct role value so phase 2 can split permissions without a
  migration.
- Role change forces re-login (claim lives in the token).

## 4. api surface strategy — where postgrest ends and edge functions begin

**Default: the browser talks straight to PostgREST (supabase-js) under
RLS.** This covers all reads and all writes where the user owns the row
and no secret or multi-party side effect is involved:

- public directory/profile reads (anon, via public view)
- client CRUD on own bookings/requests/reviews/notifications
- worker CRUD on own profile, availability, shift status, payment marking
- admin reads of queues and ledgers

**Edge Functions are mandatory when any of these hold:**

1. **A secret is used** — Daily API key, Resend, SMS gateway, Turnstile
   verification, service-role key.
2. **The caller has no account** — worker application intake.
3. **Privileged mutation of another principal** — creating the worker's
   auth user on approval, suspending accounts, hiding reviews.
4. **Multi-step invariants** — approve-worker (verification record +
   account + profile publish + notification must succeed together);
   commission calculation on payment confirmation.
5. **Fan-out side effects** — notification dispatch on state transitions
   (triggered by DB webhooks, so the transition itself can still be a
   plain RLS-checked update).

Anything not on that list stays PostgREST. This line keeps the trusted
code surface small and auditable; the full function inventory is in
`supabase-plan.md`.

## 5. realtime usage (deliberately narrow)

- `notifications` table → per-user Postgres Changes subscription powers
  the in-app notification bell.
- `appointments` (and `interviews`) row updates → dashboards and the
  interview lobby reflect accept/reject/status changes without refresh.
- Nothing else. No presence, no chat, no live location in MVP (NFR §6:
  realtime only for notifications and interview join).

## 6. key flows

### 6.1 worker application → verification → published profile

```mermaid
sequenceDiagram
    actor A as Applicant (no account)
    participant N as Next.js app
    participant EF as Edge Fn submit-worker-application
    participant DB as Postgres (RLS)
    participant ST as Storage application-docs
    actor AD as Admin/HR
    participant AP as Edge Fn approve-worker
    participant AU as Supabase Auth

    A->>N: fill application (personal data, categories, rate)
    N->>EF: submit + Turnstile token
    EF->>EF: verify Turnstile
    EF->>DB: insert worker_application (status=pending_review)
    EF->>ST: issue signed upload URLs (CNIC, selfie, certificates)
    A->>ST: upload documents
    EF-->>A: confirmation (email/SMS receipt)

    AD->>N: open application in /admin queue
    N->>DB: read application (admin RLS)
    N->>ST: short-TTL signed URLs to view documents
    AD->>AD: manual NADRA e-Verisys + credential check (PNC etc.)
    AD->>DB: insert verifications rows (method, result, note) — insert-only
    AD->>N: schedule HR video interview (optional, same interview flow §6.3)
    AD->>AP: approve
    AP->>DB: assert checks passed; create worker profile (unpublished→published)
    AP->>AU: create auth user (role=worker), send invite
    AP->>DB: audit_log entries
    AP-->>A: "you are approved" email/SMS
    Note over DB: reject path: status=rejected + reason,\nno account ever created
```

### 6.2 booking (temporary/hourly appointment)

```mermaid
sequenceDiagram
    actor C as Client
    participant N as Next.js app
    participant DB as Postgres (RLS)
    participant WH as DB webhook → Edge Fn notify
    actor W as Worker

    C->>N: pick worker, patient/service details, date + time range
    N->>DB: insert appointment (status=requested) — RLS: client owns row
    WH-->>W: email/SMS + in-app notification
    W->>DB: accept (choose concrete slot) or reject — RLS: assigned worker only
    WH-->>C: state-change notification
    Note over DB: status transitions constrained by trigger:\nrequested → accepted|rejected → in_progress → completed → rated
    W->>DB: shift events: on_my_way, arrived (GPS-stamped), checked_out
    C->>N: sees live status timeline (Realtime subscription)
    C->>DB: rating + review after completion
```

### 6.3 interview join (video)

```mermaid
sequenceDiagram
    actor C as Client
    actor W as Worker
    participant N as Next.js app
    participant DB as Postgres
    participant CR as Edge Fn create-interview-room
    participant TK as Edge Fn issue-meeting-token
    participant D as Daily.co

    C->>DB: request interview (standalone or attached to permanent request)
    W->>DB: accept a slot (status=scheduled)
    DB-->>CR: webhook on status=scheduled
    CR->>D: create private room (exp = slot end + 30min, max 3 participants)
    CR->>DB: store room name/url on interview record
    Note over C,W: at slot time, both open the in-app interview page
    C->>TK: request token (JWT proves participant)
    TK->>DB: assert caller is client/worker/admin on this interview
    TK->>D: mint meeting token (identity, expiry)
    TK-->>C: token → Daily Prebuilt iframe joins
    W->>TK: same
    Note over C,W: recording OFF by default;\nenabled only after both parties tap consent,\nconsent rows logged (PECA-aware)
    D-->>DB: room expiry ends session; interview marked completed
```

Failure fallback: if Daily room creation fails, admin pastes an external
meeting URL into the same `meeting_url` field; the interview page renders
a "join external call" link instead of the embed (ADR-07).

### 6.4 payment recording (MVP — no gateway)

```mermaid
sequenceDiagram
    actor W as Worker
    actor C as Client
    participant DB as Postgres (RLS)
    participant CC as Edge Fn commission-calc
    actor AD as Admin

    Note over W,C: service delivered; payment happens off-platform\n(cash or bank transfer)
    W->>DB: mark appointment payment: amount, method, optional proof upload
    C->>DB: confirm payment (or dispute → admin queue)
    DB-->>CC: webhook on payment confirmed
    CC->>DB: write commission_ledger row (rate by service family)
    AD->>DB: ledger view; invoice workers; suspend for non-payment (ops)
```

## 7. security & privacy architecture (mapped to requirements §6)

| nfr | mechanism |
|---|---|
| encrypted at rest | Supabase Postgres + Storage encryption at rest (provider-managed AES-256) |
| row-level access | RLS on every table; policies per family in `supabase-plan.md` |
| signed URLs for documents | private buckets; signed URLs TTL ≤ 10 min, generated on demand, never stored |
| no patient data in URLs/logs | opaque UUID routes only; patient fields travel in request bodies; Edge Functions log IDs, never payloads; Sentry scrubbing rules |
| consent at collection | consent checkboxes stored as rows (what, who, when, version); in-call recording consent logged per participant |
| deletion on request | `delete-user-data` Edge Function + documented runbook (anonymize transactional rows, hard-delete documents) |
| immutable audit | `audit_log` + `verifications` are insert-only (no UPDATE/DELETE policies for any role; enforced at DB, not convention) |
| PECA-aware recording | recording disabled unless all-party in-call consent captured; indicator always visible (Daily Prebuilt shows recording state) |

## 8. phase-2 plug-in points

| phase-2 item | where it plugs in — already accommodated |
|---|---|
| P2-1 shift surveillance (opt-in) | new `surveillance_sessions` table + Daily rooms reused per shift; consent-rows pattern already exists; recordings land in a private `recordings` bucket with retention job. No MVP table changes needed |
| P2-2 live route tracking | `shift_events` already GPS-stamps discrete statuses; add `location_pings` table + worker mobile app posting to PostgREST; client map view reads via RLS |
| P2-3 payment gateway | `payments.gateway`, `gateway_ref`, `gateway_status` columns exist (nullable); add `payment-webhook` Edge Function (Safepay/PayFast HMAC verify) writing the same rows; commission-calc unchanged |
| P2-4 NADRA Verisys API | `verifications.method` gains value `verisys_api`; add `verify-cnic` Edge Function; admin UI flips from "record manual check" to "run check" |
| P2-5 recommendations | read-only ranking over existing ratings/booking history; no schema change; candidate: Postgres materialized view first, ML later |
| P2-6 native apps / Urdu | apps consume the identical PostgREST + Edge Function surface (no bespoke mobile API needed); UI copy tables are i18n-keyed and RTL-ready per design brief |
| P2-7 online-status indicators | Supabase Realtime Presence on worker dashboard session — additive |
