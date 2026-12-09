# Reconstruction log

How this repository was rebuilt, what was missing, and what was decided. Newest first.

## 9 Dec 2026 — repository assembled, database layer implemented

**Sources used:** the 2023 FYP report; the original React/Firebase source (private); my July 2026 PRD and business rules ([product/](product/)); a July 2026 design package (requirements, architecture ADRs, schema, design system, prototype) produced with AI assistance and reviewed by me.

**Decisions**

| # | Decision | Why |
| --- | --- | --- |
| R1 | Present the product as it was: a vetted home-care staffing platform. | A request to recast it as a smartphone-CCTV app had no support in any artefact. |
| R2 | Describe it as a team project and state my own role. | The report has three authors. |
| R3 | Monitoring of workers is a phase-2, opt-in, consent-gated module, not MVP. | Workers are monitored inside private homes; Pakistan's PECA 2016 and the draft data-protection law make all-party consent and retention limits necessary (see [product/feasibility-analysis.md](product/feasibility-analysis.md)). |
| R4 | Replace Google Meet redirects with embedded Daily.co rooms for interviews. | Meet cannot be embedded or controlled ([ADR-07](architecture/tech-stack-decision.md)). |
| R5 | Supabase (Postgres + RLS) instead of Firebase. | Relational booking, vetting and ledger data; row-level security; SQL migrations ([ADR-01](architecture/tech-stack-decision.md)). |
| R6 | Next.js + TypeScript on Vercel for the app. | [ADR-05](architecture/tech-stack-decision.md). |
| R7 | Build the database layer first, with tests, before any UI. | Access rules are the riskiest part of a platform holding identity documents and patient notes. |

**What was built and verified**

- `supabase/migrations/…01_base_schema.sql`: the 30 tables, 2 views and enums from [system-design/database-schema.md](system-design/database-schema.md), in dependency order (the document listed them out of order).
- `supabase/migrations/…02_access_control.sql`: concrete row-level security. The design document only had sketches. Covers catalogue, profiles, client addresses, worker applications, worker profiles, the public directory view, appointments (with a guarded status-transition function), reviews (with a guarded submit function and rating aggregate), notifications and consents. Every other table (17 of 30) is closed except to the service role. 24 policies in total.
- `supabase/seed.sql`: cities and the 15 service subcategories from the PRD. No personal data.
- `tests/db/`: 32 pytest tests run against a real Postgres 17 with a minimal Supabase stand-in.

**Defects found in the July design and fixed**

1. `emit_admin_action()` inserted `auth.uid()` into a NOT NULL column, so seeding or any service-role write to an audited table failed (`supabase db reset` would break). Writes without a signed-in user now skip the per-admin audit row.
2. No `set_updated_at()` function existed although every mutable table relies on it. Added, with triggers on all 11 tables that have `updated_at`.
3. Schema statements were not in dependency order (e.g. `profiles` before `cities`).

**Gaps that remain**

| Gap | Status |
| --- | --- |
| Next.js application (public directory, booking, worker application, HR queue) | Not built. Specified in [design/screen-specs.md](../design/screen-specs.md); build brief in [IMPLEMENTATION_PROMPT.md](IMPLEMENTATION_PROMPT.md) |
| Edge Functions (approve-worker, delete-user-data, notifications) | Not built |
| Policies for vetting documents, interviews, payments, disputes, ledger, availability | Tables closed until each feature ships with tests |
| Custom Access Token hook (puts `user_role` in the JWT) | Designed in [architecture/supabase-plan.md](architecture/supabase-plan.md); not built |
| Original Figma files, presentation, demo video | Not found |
| Market data | Collected July 2026; prices and competitors need rechecking before any public claim |
