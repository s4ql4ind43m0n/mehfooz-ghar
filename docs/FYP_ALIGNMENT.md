# Alignment with the 2023 FYP report

The 2023 report defines the scope of this rebuild. Every feature, requirement, use case and screen it lists is kept and improved. Items the report does not contain are marked as additions.

Status key: **Built** (code + tests in this repository) · **Designed** (specified in docs/design, not coded) · **Planned** (in the roadmap).

## 1. Features (report §4.1)

| Report item | What the report asked for | How the rebuild delivers it better | Where | Status |
| --- | --- | --- | --- | --- |
| 4.1.1 Login / sign-up | Separate logins for clients and workers | One sign-in with roles carried in the token and enforced by the database; workers get accounts only after HR approval; password reset | [ADR-06](architecture/tech-stack-decision.md), `profiles` + RLS, `web/src/app/sign-in` | **Built** (client sign-up, log-in, role routing) |
| 4.1.2 Muhafiz jobs | Apply for jobs in several categories with documents | Public application with services from one family, validated CNIC and phone, consent; HR records identity and interview checks (immutable, audited), approves or rejects with a reason, then activates the account | `/apply`, `/hr`, `submit_worker_application()`, `decide_application()`, `activate_worker()` | **Built** (including document upload) |
| 4.1.3 Muhafiz for particular jobs | Apply for a specific job of one's choice | Special-job applications linked to a specific request | `special_job_applications` | DB Built (closed until UI ships), UI Designed |
| 4.1.4 Request a Muhafiz | Suggest the most suitable worker by area and need | Directory filtered by service, city and area; ranking by rating and fit; permanent-staff requests with HR-proposed candidates | `worker_public_profiles`, `permanent_staff_requests` | DB **Built**, UI Designed |
| 4.1.5 Filter available Muhafiz | Filter by the customer's criteria | Filters for service, area, gender, rating, availability | [screen-specs](../design/screen-specs.md) | Designed |
| 4.1.6 Feedback and ratings | Rate and review hired workers; rank by rating | One review per completed booking, by its client only; rating average maintained in the database; admin moderation (hidden reviews are kept but leave the page and the average) | `submit_review()`, review form on `/dashboard` | **Built** |
| 4.1.7 Online surveillance (optional) | Customer watches the worker's activity by phone during the job | Opt-in live session per booking, started only after the worker and client consent; visible indicator; no hidden monitoring | `consents`, `recordings`, [security-and-privacy](architecture/security-and-privacy.md) | Designed |

## 2. Functional requirements (report §4.2)

| Report item | Rebuild | Status |
| --- | --- | --- |
| 4.1.8 Live video call from the device camera | Embedded video rooms (Daily.co) instead of a redirect to Google Meet, which cannot be embedded; used for interviews and opt-in live sessions | Designed ([ADR-07](architecture/tech-stack-decision.md)) |
| 4.1.9 Location services to track the worker | Shift check-in events ("on my way", "arrived", "checked in/out") with location captured at each event; live map is opt-in | DB Built (`shift_events`, closed until UI ships) |
| 4.1.10 Alerts at start and end of service | Notifications fired by check-in and check-out events | DB **Built** (`notifications` + RLS), sending Planned |
| 4.1.11 Notifications for important activities | In-app (Realtime), email and SMS for booking, approval and review events | DB **Built**, sending Planned |

## 3. Quality attributes (report §4.3)

| Report item | Rebuild | Status |
| --- | --- | --- |
| 4.1.12 Route tracking | Arrival tracking from shift events; continuous tracking only with the worker's consent and only during the shift | Designed |
| 4.1.13 Most suitable Muhafiz recommendation | Ranking by service match, area, rating and availability; explainable, no black-box scoring | Designed |
| 4.1.14 Live surveillance | See 4.1.7 | Designed |
| 4.1.15 Online status | Shift status on the booking (requested → accepted → in progress → completed) | **Built** (status shown to client and worker) |
| 4.1.16 Recording the session | Recording only with all-party consent, stored privately, 30-day retention, deletion on request | Designed (`recordings` reserved) |
| 4.1.17 Performance | Measurable targets instead of "Firebase is reliable": see NFRs in [requirements.md](requirements.md) | Designed |
| 4.1.18 Extensibility | Additive migrations, modular slices, documented ADRs | **Built** (migration structure) |

## 4. Use cases (report §4.7)

| # | Report use case | Rebuild | Status |
| --- | --- | --- | --- |
| 4.7.1 | Apply as a Muhafiz | Public application, no account until approved; approval needs a passed identity check and HR interview; HR activates the account (tested) | **Built** (`/apply`, `/hr/applications/[id]`) |
| 4.7.2 | Apply as a client | Self sign-up creates a client profile; metadata can't raise the role (tested) | DB **Built** |
| 4.7.3 | Login | Email + password with role claim | **Built** |
| 4.7.4 | Browse the categories | Public catalogue: 4 categories | **Built** (`/services`) |
| 4.7.5 | Browse the subcategories | 15 services from the report and PRD | **Built** (`/services`) |
| 4.7.6 | Search for employees / workers | Public directory of published workers only, private fields hidden (tested) | **Built** (`/services/[slug]`, `/workers/[id]`) |
| 4.7.7 | Book an appointment | Client requests a time window; worker accepts, declines with a reason, starts and completes; client can cancel with a reason. Address shown to the worker only while the booking is active | **Built** (`/workers/[id]`, `/dashboard`, `/worker`) |
| 4.7.8 | Request a permanent staff member | Request → HR proposes candidates → interviews → placement | DB Built (closed until UI ships) |
| 4.7.9 | Fill the form for a special job | Special-job form triaged by HR | DB Built (closed until UI ships) |
| 4.7.10 | Online video call | Embedded interview room bound to the booking or application | Designed |

## 5. Screens (report figures 3–9, 15–21)

| Report figure | Prototype screen | Image |
| --- | --- | --- |
| Fig. 3, 15 Apply as a Muhafiz; Fig. 7 Application form | `apply-muhafiz`, `application-submitted` | — |
| Fig. 4, 16 Login / sign up | `login` | — |
| Fig. 5, 19 Browse categories and services | `browse-categories`, `browse-subcategories` | [home](../design/screenshots/mkt-home.png) |
| Fig. 6, 21 Search for workers | `worker-directory`, `worker-profile` | [directory](../design/screenshots/worker-directory.png) |
| Fig. 8 Request a permanent staff member | `request-permanent`, `request-submitted` | — |
| Fig. 20 Special requirements form | `special-job` | — |
| Fig. 9, 17, 18 Online interview, real-time surveillance | `client-appointment`, `worker-appointment` (consent flow) | [worker dashboard](../design/screenshots/worker-dashboard.png) |
| (HR approval, described in the report's roles) | `admin-queue`, `admin-review-detail` | [HR review](../design/screenshots/admin-review-detail.png) |

Open [design/prototype.html](../design/prototype.html) in a browser and use the screen picker at the top right.

## 6. Diagrams (report ch. 4–5)

| Report diagram | Rebuild equivalent |
| --- | --- |
| Fig. 10 ER diagram | [system-design/erd.md](system-design/erd.md), matching the migrations |
| Fig. 11–12 MVC architecture (high and low level) | [architecture/system-architecture.md](architecture/system-architecture.md) |
| Fig. 13 Architectural context diagram | Context diagram in [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) §4 |
| Fig. 14 Class diagram | [system-design/class-diagram.md](system-design/class-diagram.md) |
| Sequence diagrams (§5.6) | [system-design/sequence-diagrams.md](system-design/sequence-diagrams.md) |

## 7. Additions beyond the report

These came from the July 2026 planning and are not in the FYP. They are kept as optional extensions and can be dropped without affecting the report's scope.

| Addition | Why it was added |
| --- | --- |
| HR verification records per check (CNIC, credential, interview) | Makes the report's "HR hires or discards applicants" auditable |
| Payment recording, commission ledger, disputes | Business model in the PRD; the report has no payments |
| Marketing site on Webflow | Content editing without deployments |
| Audit log of admin actions (built: `/admin/audit`) | Accountability for HR and admin decisions |
| Urdu interface | Accessibility for workers |
