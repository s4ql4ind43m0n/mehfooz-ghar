# Mehfooz Ghar

A platform for hiring **verified home-care and domestic workers** in Pakistan: nurses, caregivers, nannies, housekeepers. Workers can't simply sign up and take jobs. They apply, the HR team checks their identity and credentials and interviews them, and only approved workers can be booked.

**Origin:** my final-year project at FAST-NUCES Lahore (2023). I led a team of three as product owner, solution architect, database designer, UI/UX designer and full-stack developer.\
**Now:** this repository is the blueprint to recreate it from a clean clone, with a better architecture, requirements and UX. The database layer, with access rules enforced in Postgres, is implemented and tested. The web app is the next milestone.

<img src="design/screenshots/mkt-home.png" alt="Design prototype home page: 'Hire home care and home staff you can actually trust', with verified, interviewed and rated trust points and healthcare and home-staff categories" width="900">

**Scope:** the 2023 report defines what this rebuild delivers. Every feature, use case and screen in it is kept and improved; see the [alignment map](docs/FYP_ALIGNMENT.md).

## The problem

Families looking after elderly, ill or young relatives hire through word of mouth or agencies. Credentials are hard to check, and there is little visibility once someone starts work. Skilled care workers, meanwhile, have no trusted way to show their qualifications and find steady work.

## How it works

1. **Apply.** A prospective worker (*Muhafiz*, "guardian") submits an application with identity documents and certificates. No account is created yet.
2. **Vet.** HR verifies the CNIC, checks credentials, interviews the applicant and records each check.
3. **Publish.** Approved workers get an account and a public profile with only non-sensitive fields.
4. **Book.** Clients search by service and city, book a time window, and track the booking from request to completion.
5. **Review.** After completion the client leaves one rating, which updates the worker's profile.

| Worker directory | HR applicant review | Worker dashboard |
| --- | --- | --- |
| <img src="design/screenshots/worker-directory.png" width="260" alt="Directory of verified workers with filters for area, gender and rating"> | <img src="design/screenshots/admin-review-detail.png" width="360" alt="HR review screen: documents viewer, CNIC, credential and interview checks; Approve stays disabled until all three are recorded"> | <img src="design/screenshots/worker-dashboard.png" width="260" alt="Worker mobile dashboard with new requests, today's shifts, earnings and an English/Urdu switch"> |

*Screens from the static [design prototype](design/prototype.html). All names and figures in it are fictional.*

## What is built

| Part | State |
| --- | --- |
| Product requirements, business rules, market research | Written: [docs/product/](docs/product/), [docs/requirements.md](docs/requirements.md) |
| Architecture and 12 ADRs | Written: [docs/architecture/](docs/architecture/) |
| Database: 30 tables, 2 public views, enums, audit trigger | **Implemented**: [supabase/migrations/](supabase/migrations/) |
| Row-level security, role-claim hook, guarded booking and review functions | **Implemented and tested**: 62 tests in [tests/db/](tests/db/) |
| Design system, screen specs, 23-screen prototype | Written: [design/](design/) |
| Web app: catalogue, worker directory, profiles, sign-up and log-in, booking, worker accept/start/complete, cancellation, reviews, worker applications with document upload, HR review and activation, admin tools (worker suspension, review moderation, service on/off, staff roles, audit log) | **Built**: [web/](web/); typecheck, lint, 25 unit tests and a production build pass; checked end to end in a browser against the local Supabase stack (sign-up, log-in, role routing, directory, profiles, a full booking from request to review, cancellation, an application from submission to a published worker, each admin action) |
| Disputes, notifications, payments, Edge Functions, deployment | Not built yet: [ROADMAP.md](ROADMAP.md) |

## Architecture

```mermaid
flowchart LR
  U[Clients, workers, HR] -->|HTTPS| N[Next.js app<br/>planned]
  N -->|user JWT with role claim| DB[(Supabase Postgres<br/>row-level security)]
  N --> EF[Edge Functions<br/>planned, service role]
  EF --> DB
  N --> V[Daily.co interview rooms<br/>planned]
```

The core decision: **authorization lives in the database.** Every table has row-level security; a table without a policy is closed. The browser talks to Postgres with the user's JWT, so a bug in the UI can't leak another user's data. Business rules that change state, such as moving a booking from *requested* to *accepted*, run in security-definer functions that check who is calling. Details: [docs/PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md).

What the tests prove (selection):
- Visitors see only published workers, and never identity numbers, phone, email or date of birth.
- Anyone can apply, but can't read applications back or approve themselves.
- Sign-up metadata can't make someone an admin.
- Clients book only for themselves and only published workers; other clients can't see the booking.
- Workers can't publish their own profile; status changes follow the allowed transitions only.
- One review per completed booking, by its client; the worker's rating updates.

Data model: [docs/system-design/erd.md](docs/system-design/erd.md) · Security and privacy: [docs/architecture/security-and-privacy.md](docs/architecture/security-and-privacy.md)

## Run the tests

Needs Docker and Python 3.11+.

```bash
make db-up
make test
make db-down
```

The suite builds a fresh database, applies every migration and the seed data, and runs the access-control tests as anonymous, client, worker, HR and admin users. More: [docs/SETUP.md](docs/SETUP.md).

## Then and now

| | 2023 project | Rebuild |
| --- | --- | --- |
| Front end | React 18 SPA (CRA), MUI, Bootstrap | Next.js + TypeScript + Tailwind (planned) |
| Data | Firebase, mostly static JSON in the final build | Postgres on Supabase, 30-table relational model |
| Access control | Role-based routing in React (Firebase Auth had no user groups) | Roles enforced in Postgres row-level security, tested |
| Interviews | Redirect to Google Meet | Embedded Daily.co rooms with recorded consent (planned) |
| Monitoring of workers | Proposed: live phone camera, GPS route tracking | Phase 2 only, opt-in per booking, all-party consent, 30-day retention |
| Tests / CI | Default CRA test | pytest against Postgres 17; GitHub Actions |

Full history: [docs/ORIGINAL_PROJECT.md](docs/ORIGINAL_PROJECT.md). Item-by-item mapping to the report: [docs/FYP_ALIGNMENT.md](docs/FYP_ALIGNMENT.md). Reconstruction decisions and known gaps: [docs/RECONSTRUCTION_LOG.md](docs/RECONSTRUCTION_LOG.md).

## For AI coding agents

Start with [AGENTS.md](AGENTS.md), then [docs/PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md). The next build phase is specified in [docs/IMPLEMENTATION_PROMPT.md](docs/IMPLEMENTATION_PROMPT.md).

## Author

Syed Saqlain Raza Shah Bukhari ([s4ql4ind43m0n](https://github.com/s4ql4ind43m0n)). I own the product and its decisions; parts of the documentation and code were drafted with AI coding tools and reviewed by me.
