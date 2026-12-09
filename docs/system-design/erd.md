# entity-relationship diagram — mehfooz ghar

Companion to `database-schema.md` (the DDL source of truth). Cardinalities
and key attributes only — see the schema file for full column lists,
constraints, and RLS.

```mermaid
erDiagram
    PROFILES ||--o| WORKER_PROFILES : "becomes (on approval)"
    PROFILES ||--o{ APPOINTMENTS : "books (as client)"
    PROFILES ||--o{ PERMANENT_STAFF_REQUESTS : "submits"
    PROFILES ||--o{ SPECIAL_JOB_APPLICATIONS : "submits"
    PROFILES ||--o{ INTERVIEWS : "requests (as client)"
    PROFILES ||--o{ NOTIFICATIONS : "receives"
    PROFILES ||--o{ ADMIN_ACTIONS : "performs (as admin/hr)"
    PROFILES ||--o{ VERIFICATIONS : "records (as admin/hr)"
    PROFILES ||--o{ CONSENTS : "grants"
    PROFILES ||--o{ CLIENT_ADDRESSES : "saves (as client)"
    PROFILES }o--|| CITIES : "lives in"

    CITIES ||--o{ CITY_AREAS : "has"
    CITIES ||--o{ CLIENT_ADDRESSES : "located in"

    WORKER_APPLICATIONS ||--o{ APPLICATION_DOCUMENTS : "has"
    WORKER_APPLICATIONS ||--o{ VERIFICATIONS : "audited by"
    WORKER_APPLICATIONS ||--o{ WORKER_APPLICATION_SUBCATEGORIES : "desires"
    WORKER_APPLICATIONS ||--o| WORKER_PROFILES : "approved into"
    WORKER_APPLICATIONS }o--|| CITIES : "applicant city"
    SUBCATEGORIES ||--o{ WORKER_APPLICATION_SUBCATEGORIES : ""
    CREDENTIALS |o--o{ VERIFICATIONS : "names (credential checks)"

    CATEGORIES ||--o{ SUBCATEGORIES : "has"
    SUBCATEGORIES ||--o{ WORKER_SUBCATEGORIES : "served by"
    WORKER_PROFILES ||--o{ WORKER_SUBCATEGORIES : "serves"
    WORKER_PROFILES ||--o{ WORKER_SERVICE_AREAS : "covers"
    WORKER_PROFILES }o--|| CITIES : "service area city"
    WORKER_PROFILES ||--o{ AVAILABILITY_WINDOWS : "publishes"

    WORKER_PROFILES ||--o{ APPOINTMENTS : "receives"
    SUBCATEGORIES ||--o{ APPOINTMENTS : "booked for"
    APPOINTMENTS }o--|| CITIES : "service city"
    APPOINTMENTS ||--o{ SHIFT_EVENTS : "generates"
    APPOINTMENTS ||--o| REVIEWS : "rated by"
    APPOINTMENTS ||--o{ PAYMENTS : "settled by"
    APPOINTMENTS ||--o{ DISPUTES : "may be disputed"
    APPOINTMENTS ||--o{ INTERVIEWS : "may precede (context)"

    PAYMENTS ||--o{ DISPUTES : "contested by"
    PROFILES ||--o{ DISPUTES : "raises / resolves"

    WORKER_PROFILES ||--o{ REVIEWS : "receives"

    PERMANENT_STAFF_REQUESTS ||--o{ PERMANENT_STAFF_CANDIDATES : "considers"
    WORKER_PROFILES ||--o{ PERMANENT_STAFF_CANDIDATES : "proposed as"
    PERMANENT_STAFF_REQUESTS ||--o{ INTERVIEWS : "drives"
    PERMANENT_STAFF_REQUESTS ||--o{ PAYMENTS : "settled by (placement fee)"
    SUBCATEGORIES ||--o{ PERMANENT_STAFF_REQUESTS : "requested category"

    SPECIAL_JOB_APPLICATIONS ||--o{ INTERVIEWS : "may drive"
    WORKER_PROFILES ||--o{ SPECIAL_JOB_APPLICATIONS : "matched to"

    INTERVIEWS ||--o{ CONSENTS : "gated by"
    INTERVIEWS ||--o| RECORDINGS : "may produce (phase-2)"
    WORKER_APPLICATIONS ||--o{ INTERVIEWS : "hr-applicant context"
    WORKER_PROFILES ||--o{ INTERVIEWS : "attends (as worker)"

    PAYMENTS ||--o{ COMMISSION_LEDGER : "generates"
    COMMISSION_RATES ||--o{ COMMISSION_LEDGER : "priced by"
    WORKER_PROFILES ||--o{ COMMISSION_LEDGER : "owes/earns"

    PROFILES {
        uuid id PK
        user_role role
        text full_name
        text phone
        uuid city_id FK
        boolean is_active
    }
    WORKER_APPLICATIONS {
        uuid id PK
        text full_name
        text cnic_number
        application_status status
        service_family desired_service_family
    }
    APPLICATION_DOCUMENTS {
        uuid id PK
        uuid application_id FK
        text doc_type
        text storage_path
    }
    VERIFICATIONS {
        uuid id PK
        uuid application_id FK
        verification_method method
        verification_result result
        uuid credential_id FK "nullable; set when method=credential"
        uuid verified_by FK
        text note
    }
    CREDENTIALS {
        uuid id PK
        text name
        text issuing_body
        service_family service_family
        boolean is_active
    }
    CATEGORIES {
        uuid id PK
        text slug
        service_family family
    }
    SUBCATEGORIES {
        uuid id PK
        uuid category_id FK
        text slug
    }
    WORKER_PROFILES {
        uuid id PK "FK to profiles.id"
        uuid application_id FK
        numeric rate
        rate_unit rate_unit
        worker_profile_status status
        numeric rating_avg
        boolean is_featured
    }
    WORKER_SUBCATEGORIES {
        uuid worker_id FK
        uuid subcategory_id FK
    }
    WORKER_SERVICE_AREAS {
        uuid worker_id FK
        uuid city_id FK
        text area
    }
    AVAILABILITY_WINDOWS {
        uuid id PK
        uuid worker_id FK
        int day_of_week
        time start_time
        time end_time
    }
    CITIES {
        uuid id PK
        text name
        boolean is_launched
    }
    CITY_AREAS {
        uuid id PK
        uuid city_id FK
        text name
        boolean is_active
    }
    CLIENT_ADDRESSES {
        uuid id PK
        uuid client_id FK
        text label
        text address
        uuid city_id FK
        boolean is_default
    }
    APPOINTMENTS {
        uuid id PK
        uuid client_id FK
        uuid worker_id FK
        uuid subcategory_id FK
        text patient_name
        appointment_status status
        numeric price_agreed
    }
    SHIFT_EVENTS {
        uuid id PK
        uuid appointment_id FK
        shift_event_type event_type
        numeric lat
        numeric lng
        timestamptz recorded_at
    }
    PERMANENT_STAFF_REQUESTS {
        uuid id PK
        uuid client_id FK
        uuid subcategory_id FK
        permanent_request_status status
    }
    PERMANENT_STAFF_CANDIDATES {
        uuid id PK
        uuid request_id FK
        uuid worker_id FK
        text client_decision
    }
    SPECIAL_JOB_APPLICATIONS {
        uuid id PK
        uuid client_id FK
        special_job_status status
        uuid matched_worker_id FK
    }
    INTERVIEWS {
        uuid id PK
        uuid client_id FK
        uuid worker_id FK
        interview_context context
        interview_status status
        text daily_room_url
        text recording_url
    }
    CONSENTS {
        uuid id PK
        uuid subject_id FK
        consent_scope scope
        text reference_type
        uuid reference_id
        timestamptz granted_at
        timestamptz revoked_at
    }
    RECORDINGS {
        uuid id PK
        text session_type
        uuid session_id
        uuid[] consent_ids
        timestamptz retention_expires_at
    }
    REVIEWS {
        uuid id PK
        uuid appointment_id FK
        uuid worker_id FK
        int rating
        text_array tags
        review_moderation_status moderation_status
    }
    PAYMENTS {
        uuid id PK
        uuid appointment_id FK
        uuid permanent_request_id FK
        numeric amount
        payment_method method
        payment_status status
    }
    DISPUTES {
        uuid id PK
        uuid appointment_id FK
        uuid payment_id FK
        uuid raised_by FK
        dispute_reason_type reason_type
        dispute_status status
        uuid assigned_admin FK
    }
    COMMISSION_RATES {
        uuid id PK
        service_family service_family
        numeric percentage
    }
    COMMISSION_LEDGER {
        uuid id PK
        uuid payment_id FK
        uuid worker_id FK
        numeric commission_amount
        numeric net_to_worker
        boolean invoiced
        boolean collected
    }
    NOTIFICATIONS {
        uuid id PK
        uuid recipient_id FK
        text type
        timestamptz read_at
    }
    ADMIN_ACTIONS {
        uuid id PK
        uuid actor_id FK
        text action
        text target_type
        uuid target_id
    }
```

## narrative

**Worker lifecycle.** A `WORKER_APPLICATIONS` row (no account) accumulates
`APPLICATION_DOCUMENTS` and one-or-more `VERIFICATIONS` rows as admin/HR
work the vetting queue; on approval it becomes exactly one
`WORKER_PROFILES` row, which is itself a 1:1 extension of `PROFILES`
(same primary key as the newly-created `auth.users`/`profiles` row). From
there, `WORKER_PROFILES` fans out into `WORKER_SUBCATEGORIES` (which
`CATEGORIES`/`SUBCATEGORIES` it serves), `WORKER_SERVICE_AREAS`, and
`AVAILABILITY_WINDOWS` — the three facets a client's search/filter (UC-06)
queries against. Each `VERIFICATIONS` row whose `method = 'credential'`
optionally points at a `CREDENTIALS` catalog row (the recognized certificate
+ issuing body), so the approved worker's passed credential checks can be
surfaced — name, issuing body, date verified — on the public profile
(APP-12) through the `worker_public_credentials` view (a whitelisted
projection, not an ERD entity), the same view-as-boundary pattern that
`worker_public_profiles` uses to keep CNIC/PII out of public reads.

**Booking → interview → shift → review → payment.** A `PROFILES` row
acting as client creates an `APPOINTMENTS` row against a `WORKER_PROFILES`
row for a chosen `SUBCATEGORIES`; the same client/worker pair can
independently have an `INTERVIEWS` row (its `context` column says whether
it's standalone, tied to a `PERMANENT_STAFF_REQUESTS` row, a
`SPECIAL_JOB_APPLICATIONS` row, or a pre-account `WORKER_APPLICATIONS` HR
interview). Once an appointment is accepted, its execution is tracked as a
one-to-many stream of `SHIFT_EVENTS` rather than fields on the
appointment itself. Completion allows exactly one `REVIEWS` row
(unique per appointment) and one-or-more `PAYMENTS` rows, each of which
generates an append-only `COMMISSION_LEDGER` entry priced against the
currently-effective `COMMISSION_RATES` row for that service family.

**Placement and special jobs share the worker/interview backbone.**
`PERMANENT_STAFF_REQUESTS` fans out into candidate proposals
(`PERMANENT_STAFF_CANDIDATES`, many workers per request) and its own
`INTERVIEWS`/`PAYMENTS` rows (placement fee, not a per-appointment
payment); `SPECIAL_JOB_APPLICATIONS` is lighter-weight — a client-authored
row that admin triages to a single `matched_worker_id` — reflecting that
it is a routing mechanism into the other two flows rather than its own
full lifecycle.

**Reference and convenience data.** `CITY_AREAS` is the canonical
neighborhood list per `CITIES` that every area dropdown reads from (signup,
worker application, directory filter, profile editor); the transactional
area columns stay free-text labels rather than FKs, so `CITY_AREAS` is a
seed/lookup source, not a hard constraint. `CLIENT_ADDRESSES` is the
client's self-owned, reusable address book that pre-fills a booking's
service address — kept separate from the immutable per-appointment address
snapshot so editing or deleting a saved address never rewrites history.

**Audit and notification entities cross-cut everything.** `CONSENTS`,
`ADMIN_ACTIONS`, and `NOTIFICATIONS` all reference other entities loosely
(via `reference_type`/`reference_id` or `target_type`/`target_id`
polymorphic pairs) rather than one dedicated FK per possible source table
— deliberately, since new event-producing tables should not require
migrating the audit/notification schema.
