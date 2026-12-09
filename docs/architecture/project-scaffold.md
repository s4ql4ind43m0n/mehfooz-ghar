# project scaffold — mehfooz ghar

The concrete repo layout for the Next.js app + Supabase project, the local
dev setup, the env-var inventory, and a day-1 runbook that takes a developer
from an empty clone to a running local stack. **No application code here** —
structure, config, and commands only. Binding decisions: ADR-11 (single repo,
pnpm, no monorepo framework), ADR-05 (Next.js App Router + TS + Tailwind +
shadcn/ui), ADR-12 (local/staging/prod as separate Supabase projects), ADR-06
(RLS-first, JWT role claim). Table/function names trace to
`docs/system-design/database-schema.md` and `docs/system-design/interface-design.md`.

`**[verify]**` marks a version/flag to re-check at build time.

---

## 1. top-level repository layout

Per ADR-11 — one repo, three first-class directories plus tooling:

```
mehfooz-ghar/
├── web/                      # the entire Next.js custom product
├── supabase/                 # config.toml, migrations, functions, seed, tests
├── docs/                     # this documentation set (already present)
├── .github/
│   └── workflows/            # ci.yml, deploy-staging.yml (environments-and-operations.md §3)
├── .gitignore
├── .nvmrc                    # pin Node LTS (e.g. 20.x) **[verify]**
├── package.json              # root: workspace scripts only (lint/test orchestration), no app deps
├── pnpm-workspace.yaml       # lists web/ (supabase/functions vendored per-function by Deno)
└── README.md                 # points at docs/, summarizes the day-1 runbook below
```

No Turborepo/Nx (ADR-11): a single Next.js package plus a `supabase/` folder
does not need a monorepo runner. `pnpm-workspace.yaml` exists only so a future
second package (P2-6 mobile app sharing types) is an additive change, not a
restructure.

---

## 2. `web/` — Next.js App Router layout

Route groups separate the three human surfaces (public, authenticated app,
admin) that ADR-04 and `system-architecture.md` §2 define. The App Router's
parenthesised groups `(marketing-bridge)`, `(app)`, `(admin)` carve auth
boundaries without adding URL segments.

```
web/
├── app/
│   ├── layout.tsx                     # root layout, providers, Tailwind globals
│   ├── page.tsx                       # app-subdomain landing / redirect to directory
│   ├── (public)/                      # anon, no session required
│   │   ├── muhafiz/
│   │   │   ├── page.tsx               # directory (SSR/ISR) — worker_public_profiles (view)
│   │   │   └── [workerId]/page.tsx    # public profile (SSR/ISR) — FR-4, ADR-03
│   │   ├── apply/page.tsx             # worker application intake (anon) — submit-worker-application
│   │   ├── sitemap.ts                 # FR-4 SEO
│   │   └── robots.ts
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   ├── signup/page.tsx            # client self-signup only (workers never self-register, §auth)
│   │   └── callback/route.ts          # @supabase/ssr code-exchange route handler
│   ├── (app)/                         # requires a Supabase session (middleware-gated)
│   │   ├── layout.tsx                 # reads session server-side, redirects anon → /login
│   │   ├── dashboard/page.tsx         # role-aware client/worker dashboard (FR-15)
│   │   ├── bookings/                  # appointments: list, [id], new (UC-07)
│   │   ├── requests/                  # permanent_staff_requests + special_job_applications (UC-08/09)
│   │   ├── interviews/[id]/page.tsx   # Daily Prebuilt embed + issue-meeting-token (UC-10, FR-9)
│   │   ├── worker/                    # worker profile edit, availability, shift actions (UC-13/14)
│   │   ├── payments/                  # mark/confirm payment, ledger view (UC-15)
│   │   └── notifications/page.tsx     # bell + Realtime subscription
│   └── (admin)/
│       └── admin/                     # role-gated route group (ADR-04) — /admin/*
│           ├── layout.tsx             # asserts admin/hr claim server-side (UX gate; RLS is real gate)
│           ├── applications/          # vetting queue, verification recording (UC-01/12)
│           ├── workers/               # suspend/terminate, publish (FR-14)
│           ├── reviews/page.tsx       # moderation (FR-10)
│           ├── ledger/page.tsx        # commission oversight (FR-15)
│           └── catalog/               # categories/subcategories CRUD (FR-14)
├── components/
│   ├── ui/                            # shadcn/ui copy-in primitives (ADR-05, no runtime dep)
│   ├── directory/                     # profile card, filter bar
│   ├── booking/                       # booking form, status timeline
│   ├── interview/                     # DailyEmbed wrapper, consent controls
│   └── admin/                         # queue tables, verification form
├── lib/
│   ├── supabase/
│   │   ├── client.ts                  # browser client (@supabase/ssr createBrowserClient)
│   │   ├── server.ts                  # server-component client (cookie-based)
│   │   └── middleware.ts              # session refresh helper used by middleware.ts
│   ├── functions.ts                   # typed wrappers over supabase.functions.invoke(...)
│   ├── validation/                    # zod schemas shared client + server (mirror interface-design.md)
│   └── constants.ts                   # enums mirrored from DB, signed-URL TTL, join-window minutes
├── types/
│   └── database.types.ts              # `supabase gen types typescript` output (generated, committed)
├── middleware.ts                      # session refresh + coarse route-group gating (UX, not security)
├── public/                            # static assets, favicons
├── tailwind.config.ts
├── next.config.ts                     # image domains (Supabase storage), sin1 region hint
├── tsconfig.json
├── package.json                       # web app deps
└── .env.local                         # gitignored — see §4
```

Notes:
- `types/database.types.ts` is generated from the local DB and committed so CI
  typechecks against the schema without a live DB. Regenerate on every
  migration (see §5 runbook and the `db:types` script).
- `middleware.ts` route gating is **UX only** — hiding `/admin` from a
  non-admin is convenience; the real boundary is RLS (ADR-06). Never rely on
  middleware for authorization.
- Vercel functions/SSR pinned to `sin1` to keep server-render → DB hops local
  to the Singapore Supabase region (ADR-10).

---

## 3. `supabase/` layout

```
supabase/
├── config.toml                        # local stack config: ports, auth hooks, storage
├── migrations/                        # timestamped SQL — the source of truth for schema + RLS
│   ├── 0001_extensions_and_enums.sql  # pgcrypto/gen_random_uuid, all CREATE TYPE (schema §0)
│   ├── 0002_catalog.sql               # cities, categories, subcategories (created before profiles)
│   ├── 0003_profiles_and_auth.sql     # profiles, signup trigger, custom-access-token hook fn
│   ├── 0004_worker_vetting.sql        # worker_applications, application_documents, verifications
│   ├── 0005_worker_profiles.sql       # worker_profiles, subcategories, service_areas, availability, view
│   ├── 0006_bookings.sql              # appointments, shift_events + status-transition triggers
│   ├── 0007_placements.sql            # permanent_staff_requests/candidates, special_job_applications
│   ├── 0008_interviews_consent.sql    # interviews, consents, recordings (reserved)
│   ├── 0009_reviews.sql               # reviews + rating-aggregate trigger
│   ├── 0010_payments_commission.sql   # payments, commission_rates, commission_ledger
│   ├── 0011_notifications_audit.sql   # notifications, admin_actions
│   ├── 0012_rls_policies.sql          # every policy, grouped by family (rls-policy-catalog.md)
│   ├── 0013_immutability_triggers.sql # append-only triggers for verifications/consents/ledger/audit
│   └── 0014_storage_buckets.sql       # bucket creation + storage RLS policies (supabase-plan.md §3)
├── functions/                         # one dir per Edge Function (Deno, interface-design.md §1)
│   ├── _shared/                       # cors, auth-assert helpers, audit-write helper, clients
│   ├── submit-worker-application/index.ts
│   ├── approve-worker/index.ts
│   ├── reject-application/index.ts
│   ├── create-interview-room/index.ts
│   ├── issue-meeting-token/index.ts
│   ├── notify/index.ts
│   ├── send-auth-sms/index.ts
│   ├── commission-calc/index.ts
│   ├── delete-user-data/index.ts
│   ├── admin-cancel-appointment/index.ts
│   ├── sync-featured-workers/index.ts        # optional/cuttable (integrations.md §5)
│   ├── verify-cnic/                          # phase-2 reserved (dir stub, no MVP deploy)
│   └── payment-webhook/                      # phase-2 reserved
├── seed.sql                           # synthetic Lahore data — NEVER production data (ADR-12)
└── tests/                             # pgTAP or scripted supabase-js RLS deny-case tests (CI §3)
```

Migration ordering rule: `cities` before `profiles` (profiles FKs city), and
enums/extensions first (schema §0 note). Policies land after all tables exist
(0012) so a policy never references a not-yet-created table. Immutability
triggers (0013) are separate from table DDL so the append-only guarantee is
reviewable as one artifact.

The migration→function mapping is the RLS-vs-Edge split made physical: every
`functions/<name>/` directory corresponds to a row in `interface-design.md`
§1; everything else is direct PostgREST (interface-design.md §2) and has no
function directory by design.

---

## 4. env var inventory

Two trust tiers (from `environments-and-operations.md` §2). **Public** vars
ship to the browser bundle and are safe there because RLS is the real
boundary (ADR-06). **Secret** vars live only in Supabase Edge Function
secrets — never in Vercel env, never in the repo, never in the browser.

### 4.1 web app — public (Vercel env, `NEXT_PUBLIC_*` where browser-read)

| var | purpose | notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | public by design |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon API key | public by design; RLS bounds it |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Turnstile widget key | public (site key) |
| `NEXT_PUBLIC_APP_URL` | `https://app.mehfoozghar.pk` | canonical URLs, redirects |
| `NEXT_PUBLIC_MARKETING_URL` | `https://mehfoozghar.pk` | logo back-link (ADR-04) |

### 4.2 edge function secrets (Supabase project secrets, per environment)

| secret | used by | source |
|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | every privileged function | Supabase project (auto-present in function env) |
| `SUPABASE_URL` | all functions | auto-present in function env |
| `DAILY_API_KEY` | create-interview-room, issue-meeting-token | Daily dashboard |
| `RESEND_API_KEY` | notify, submit-worker-application, reject-application | Resend |
| `SMS_GATEWAY_KEY` / `SMS_GATEWAY_URL` | send-auth-sms, notify | chosen PK gateway (integrations.md §3) |
| `TURNSTILE_SECRET_KEY` | submit-worker-application | Cloudflare |
| `WEBFLOW_API_TOKEN` | sync-featured-workers (optional) | Webflow (scoped to CMS) |
| `NADRA_*` (phase-2) | verify-cnic | Nishan onboarding (reserved) |
| `GATEWAY_HMAC_SECRET` (phase-2) | payment-webhook | Safepay/PayFast (reserved) |

### 4.3 CI secrets (GitHub Actions repository/environment secrets)

| secret | purpose |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | `supabase db push` in deploy-staging.yml |
| `SUPABASE_STAGING_PROJECT_REF` / `SUPABASE_PROD_PROJECT_REF` | target project on push |
| `VERCEL_TOKEN` / `VERCEL_ORG_ID` / `VERCEL_PROJECT_ID` | deploy hooks |

### 4.4 local dev — `web/.env.local` (gitignored)

Points at the local `supabase start` stack. The CLI prints these on start:
`NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321`, the local
`NEXT_PUBLIC_SUPABASE_ANON_KEY`, and a local service-role key that is only
ever consumed by the local functions runtime (`supabase functions serve`),
never imported into the Next.js bundle.

A committed `web/.env.local.example` lists every var name (no values) so a new
developer knows exactly what to fill in. The Turnstile site key can use
Cloudflare's public test key locally so the apply form works offline
**[verify test-key value at build]**.

---

## 5. day-1 setup runbook

From empty machine to a running local stack. Assumes macOS/Linux; Docker
Desktop must be running (Supabase local stack is Docker-based).

**Prerequisites**
1. Install Node LTS (match `.nvmrc`), then `corepack enable` (provides pnpm).
2. Install the Supabase CLI (`brew install supabase/tap/supabase` or the
   documented installer) — **[verify current install method]**.
3. Ensure Docker Desktop is installed and running.

**Bootstrap**
```
git clone <repo> mehfooz-ghar && cd mehfooz-ghar
pnpm install                       # installs web/ deps
supabase start                     # boots local Postgres+Auth+Storage+Studio (Docker)
supabase db reset                  # applies supabase/migrations/* then seed.sql
```
`supabase start` prints the local API URL, anon key, service-role key, and
Studio URL. `supabase db reset` gives a full schema + RLS + synthetic seed
data offline (ADR-12 local tier).

**Wire the app**
```
cp web/.env.local.example web/.env.local
# paste the URL + anon key printed by `supabase start` into web/.env.local
pnpm --filter web db:types         # supabase gen types typescript > types/database.types.ts
```

**Run**
```
supabase functions serve           # serves Edge Functions locally (separate terminal)
pnpm --filter web dev              # next dev on http://localhost:3000
```

**Verify the stack is healthy**
- Open Supabase Studio (URL from `supabase start`) → tables + seed rows exist.
- Open `http://localhost:3000/muhafiz` → seeded published workers render
  (direct PostgREST read through the public view, no login).
- Sign up a client (email OTP works via local Inbucket mail catcher at the
  Studio-printed URL) → confirms Auth + the signup trigger creating a
  `profiles` row.
- Run `supabase test db` (or the scripted RLS suite) → the deny-case tests
  from `rls-policy-catalog.md` pass locally, matching CI (`environments-and-operations.md` §3).

**Suggested package scripts** (names only — implemented at build):
`dev`, `build`, `lint`, `typecheck`, `test`, `db:types` (regenerate types),
`db:reset` (wrap `supabase db reset`), `test:rls` (wrap `supabase test db`).

**Common day-1 snags**
- Docker not running → `supabase start` hangs; start Docker first.
- Stale types after a new migration → re-run `db:types`; CI typecheck catches
  a forgotten regen.
- Functions can't read secrets locally → set them in a local
  `supabase/.env` for `functions serve` (gitignored), mirroring §4.2 names.

---

## 6. what this scaffold deliberately omits

- No `pages/` directory — App Router only (ADR-05).
- No custom API server / Express routes — PostgREST + Edge Functions are the
  entire backend (ADR-01).
- No monorepo tooling, no shared-package directory yet (ADR-11) — added only
  when a real second package appears.
- No Webflow presence in the repo — it is a hosted artifact; back it up by
  periodic export (`environments-and-operations.md` §4), not by committing.
</content>
</invoke>
