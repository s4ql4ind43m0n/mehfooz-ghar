# Project context

The single source of truth for anyone, human or AI agent, picking up Mehfooz Ghar from a clean clone. Read this first, then [AGENTS.md](../AGENTS.md).

## 1. What Mehfooz Ghar is

A web platform for Pakistan that connects families and organisations with **verified home-healthcare and domestic workers**. It is a structured hiring service, not an open marketplace: workers apply, the platform's HR team checks identity and credentials and interviews them, and only then can they be booked.

- **Primary services:** staff nurse, ICU nurse, caregiver, physiotherapist, speech therapist, midwife, paediatric nurse.
- **Secondary services:** babysitter, nanny, mother's helper, governess, housekeeper, maid, cleaner, office assistant.
- **Booking types:** temporary/hourly appointments; requests for permanent staff; special-job requests.
- **Launch city:** Lahore. Karachi and Islamabad later.

It began as my 2023 final-year project, which I led (team of three). It is not deployed anywhere. **This repository exists so the project can be recreated from a clean clone** with better architecture, functional and non-functional requirements, and UI/UX. History: [ORIGINAL_PROJECT.md](ORIGINAL_PROJECT.md). Rebuild decisions: [RECONSTRUCTION_LOG.md](RECONSTRUCTION_LOG.md).

## 2. Who uses it

| Role | Does | Created by |
| --- | --- | --- |
| Client | Books workers, requests permanent staff, reviews completed work | Self sign-up |
| Worker (*Muhafiz*) | Applies, keeps a profile, accepts and completes bookings | HR, after approval (no self sign-up) |
| HR | Reviews applications, verifies identity and credentials, interviews, approves | Admin |
| Admin | Categories, users, disputes, configuration | Admin |
| Owner | Business reporting | Admin |

Rules: [product/business-rules.md](product/business-rules.md). Requirements and use cases: [requirements.md](requirements.md).

## 3. Status (9 Dec 2026)

| Layer | State |
| --- | --- |
| Product strategy, requirements, business rules | Written (July 2026) |
| Architecture and ADRs | Written ([architecture/](architecture/)) |
| Database schema, ERD, data dictionary | Written ([system-design/](system-design/)) |
| Database migrations + row-level security + auth hook | **Implemented and tested** (62 tests) |
| Design system, screen specs, clickable prototype | Written ([design/](../design/)); prototype is static HTML |
| Next.js app: slices 1–4 (auth, catalogue, directory, profiles, booking, reviews, applications, HR review, admin tools) | **Built** in `web/`; unit-tested, builds, and checked end to end in a browser against local Supabase |
| Disputes, notifications, payments, Edge Functions | **Not built**; see [IMPLEMENTATION_PROMPT.md](IMPLEMENTATION_PROMPT.md) |
| Deployment | Not deployed |

Never describe anything in the "Not built" rows as working.

## 4. Architecture in one paragraph

A Next.js (TypeScript, Tailwind) app on Vercel talks directly to Supabase: Postgres with row-level security (RLS) for all data, Supabase Auth (email + password), Storage for documents and photos, Edge Functions for privileged workflows (approving a worker, deleting user data, sending notifications), and Realtime for in-app notifications. A custom access-token hook puts the user's role (`user_role`) into the JWT, and every policy reads it. Interviews run in embedded Daily.co rooms. Email through Resend; SMS through a local gateway. Supabase region: Singapore. Full detail: [architecture/system-architecture.md](architecture/system-architecture.md) and [architecture/tech-stack-decision.md](architecture/tech-stack-decision.md) (ADR-01 to ADR-12).

```mermaid
flowchart LR
  subgraph Users
    C[Client] --- W[Worker] --- H[HR / Admin]
  end
  Users -->|HTTPS| N[Next.js app on Vercel]
  N -->|supabase-js, user JWT| DB[(Supabase Postgres + RLS)]
  N --> ST[Supabase Storage]
  N --> EF[Edge Functions<br/>service role]
  EF --> DB
  EF --> M[Resend email / SMS gateway]
  N --> V[Daily.co rooms]
  DB -. Realtime .-> N
```

## 5. Data and access model

30 tables and 2 public views ([system-design/database-schema.md](system-design/database-schema.md), [system-design/erd.md](system-design/erd.md)). The access model is enforced in the database, not the app:

- RLS is on for every table. A table with no policy is reachable only by the service role.
- Public visitors see the catalogue, published worker profiles (through `worker_public_profiles`, which leaves out identity numbers, phone, email and date of birth) and visible reviews.
- Anyone can submit a worker application but cannot read it back or pre-approve it.
- Clients create appointments only for themselves, only with published workers. Status changes go through `transition_appointment()`, which allows only the legal moves for the caller's side of the booking.
- Reviews go through `submit_review()`: one per completed appointment, by its client; it updates the worker's rating.

Implemented in [`supabase/migrations/`](../supabase/migrations/), proven by [`tests/db/`](../tests/db/).

## 6. Monitoring and privacy

The 2023 design included optional live surveillance of workers during shifts, session recording and GPS route tracking. In the rebuild these are **phase 2, opt-in per booking**, need recorded consent from client, worker and patient (or representative), show a visible recording indicator, and keep recordings for 30 days at most. The `recordings` table exists but nothing writes to it. See [architecture/security-and-privacy.md](architecture/security-and-privacy.md) and [product/feasibility-analysis.md](product/feasibility-analysis.md).

## 7. Glossary

| Term | Meaning |
| --- | --- |
| Muhafiz | "Guardian": a worker on the platform |
| CNIC | Pakistan's computerised national identity card |
| NADRA | National Database and Registration Authority; verification methods are recorded in `verifications.method` |
| PECA | Prevention of Electronic Crimes Act 2016 |
| RLS | Postgres row-level security |
| Service role | Supabase key that bypasses RLS; used only in Edge Functions |

## 8. Where things are

| Need | Go to |
| --- | --- |
| What the 2023 report asked for, and how each item is delivered | [FYP_ALIGNMENT.md](FYP_ALIGNMENT.md) |
| Run the tests | [SETUP.md](SETUP.md) |
| Deploy | [DEPLOYMENT.md](DEPLOYMENT.md) |
| Build the app next | [IMPLEMENTATION_PROMPT.md](IMPLEMENTATION_PROMPT.md) |
| Product, market, pricing | [product/](product/) |
| UI | [design/design-system.md](../design/design-system.md), [design/screen-specs.md](../design/screen-specs.md), [design/prototype.html](../design/prototype.html) |
| Roadmap | [ROADMAP.md](../ROADMAP.md) |
| Security | [SECURITY.md](../SECURITY.md), [architecture/security-and-privacy.md](architecture/security-and-privacy.md) |
