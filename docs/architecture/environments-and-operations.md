# environments and operations — mehfooz ghar

Companion to `tech-stack-decision.md` (ADR-11 repo layout, ADR-12
environments), `supabase-plan.md` (§policy testing references this doc's
§3 ci), and `system-architecture.md`. Scope: how a 2–4 person team ships,
runs, and recovers this system without dedicated ops headcount. Everything
here is deliberately lean — add process only when the team outgrows the
simple version.

---

## 1. environments

Three tiers, three separate Supabase projects (ADR-12) — no preview
branching at this stage.

| tier | supabase project | app hosting | data | who |
|---|---|---|---|---|
| **local** | `supabase start` (CLI, Docker) per developer | `next dev` | seed.sql synthetic data only | each developer |
| **staging** | free-tier project, `ap-southeast-1` | Vercel preview + one persistent staging alias | synthetic seed data only — **never production data** | whole team, QA before merge |
| **production** | Pro project, `ap-southeast-1` (ADR-10) | Vercel production | real user data | live users |

```mermaid
flowchart LR
    dev["developer laptop\nsupabase start + next dev"] -->|git push, PR| gh["GitHub"]
    gh -->|CI: lint, typecheck, RLS tests| ci["CI checks"]
    ci -->|pass| pr["PR review\n(Vercel preview deploy\nagainst staging project)"]
    pr -->|merge to main| staging["staging\nSupabase project + Vercel staging alias\nmigrations auto-applied"]
    staging -->|manual promote: tag / release| prod["production\nSupabase Pro + Vercel production\nmigrations applied, then app deployed"]
```

Rules:
- Every schema change is a migration file in `supabase/migrations/`, applied
  in the same order to every tier — no hand-edited prod schema, ever.
- Webflow has no environment concept (it *is* production); edits are
  previewed in Webflow's own staging/publish flow before "Publish to
  mehfoozghar.pk".
- Production data (CNIC images, patient details) must never be copied into
  staging or local — this is a privacy control (requirements §6), not a
  convenience call. Seed scripts generate fake applicants/clients/bookings.

## 2. secrets handling

| secret class | examples | lives in | never in |
|---|---|---|---|
| Edge Function secrets | Daily API key, Resend API key, SMS gateway key, Turnstile secret key, Webflow CMS token, service-role key | Supabase project secrets (`supabase secrets set`), per environment | git, Vercel env, browser bundle |
| Vercel env (public/build) | Supabase project URL, Supabase anon key, Turnstile site key | Vercel project env vars, scoped per environment (dev/preview/prod) | — (anon key + URL are meant to be public; RLS is the real boundary) |
| CI secrets | Supabase access token (for `supabase db push`), Vercel deploy token | GitHub Actions repository secrets | committed files, workflow logs (masked) |
| local dev | `.env.local` with local Supabase CLI keys | developer machine, gitignored | committed anywhere |

Rotation: any secret touched by an offboarding teammate or suspected
exposure is rotated same-day (service-role key first — it bypasses RLS).
No secret is shared over chat; use the password manager / GitHub
environment secrets UI.

## 3. ci/cd

GitHub Actions, two workflows, kept small on purpose:

**`ci.yml`** — on every PR:
1. install (pnpm), lint, typecheck.
2. `supabase db reset` against a CI-local Supabase (via CLI + Docker) using
   the migrations in the PR.
3. **RLS policy tests** (pgTAP, run via `supabase test db`, or a scripted
   supabase-js test suite hitting the local instance with test JWTs per
   role) — the deny cases from `supabase-plan.md` §2 (e.g., "client B
   cannot read client A's appointment", "anon cannot insert
   worker_applications directly", "no role can UPDATE `audit_log`") are
   asserted here, not hoped for.
4. app unit/integration tests (business logic: XP-equivalent commission
   calc, status-transition triggers tested at the DB layer too).
5. Vercel automatically builds a **preview deployment** for the PR, wired
   to the **staging** Supabase project, giving reviewers a live URL.

**`deploy-staging.yml`** — on merge to `main`:
1. `supabase db push` migrations to the staging project.
2. Vercel deploys `main` to the staging alias.

**Production promotion** is manual and deliberate (small team, sensitive
data): tag a release → `supabase db push --project-ref <prod>` (run by a
team member, not fully automated, until the team trusts the pipeline more)
→ Vercel promote-to-production. This is the one place a human clicks
"go", by design — schema changes touching patient/verification data get a
second set of eyes.

Out of scope for MVP CI: E2E browser tests (Playwright) — add once the
core flows stabilize; visual regression tooling — not worth it yet.

## 4. backups and recovery

| what | mechanism | retention | restore path |
|---|---|---|---|
| Postgres (prod) | Supabase Pro daily backups (included) | 7 days on Pro; consider the Point-in-Time-Recovery add-on once real revenue exists **[verify current Pro backup window at build time]** | Supabase dashboard restore, or `pg_dump`-based manual restore to a fresh project |
| Postgres (staging) | none beyond migrations + seed script | n/a — staging is disposable, rebuild from `supabase db reset` | re-run seed |
| Storage buckets (`application-docs`, `payment-proofs`, `profile-photos`) | not covered by Postgres PITR — separate concern. MVP: a monthly `pg_cron`-scheduled Edge Function syncs bucket contents to a secondary object store (or, minimally, Supabase's own storage redundancy is relied on and a manual export is taken before any risky migration) **[operational note: formalize once document volume grows past what a manual export can cover]** | monthly snapshot minimum | manual restore from snapshot |
| Webflow | periodic manual export (Webflow project export) before major redesigns | ad hoc | re-import / republish |
| Secrets | password manager + GitHub/Vercel/Supabase secret stores are themselves the source of truth; no separate backup needed (regenerate if lost, don't restore) | — | rotate + reset dependent configs |
| Code | GitHub is the backup (no single-machine source of truth) | full history | `git clone` |

Disaster scenario ("prod Supabase project is gone"): restore from the
latest daily backup into a new project, repoint Vercel env vars, re-run
Storage restore from the last snapshot, accept the gap between snapshot
and incident as data loss, disclose to affected users per the data-deletion
/ breach posture in `system-architecture.md` §7. This is a documented
runbook step, not a rehearsed drill, at MVP scale — revisit once user
count justifies a real DR exercise.

## 5. monitoring and observability

Kept to free/near-free tiers matching the cost posture in
`tech-stack-decision.md`:

| concern | tool | what it watches |
|---|---|---|
| app errors (client + server) | Sentry (free → Team $26/mo at volume) | Next.js exceptions, Edge Function errors (via Sentry's Deno/Supabase integration); payloads scrubbed — IDs only, never patient fields or documents, per `system-architecture.md` §7 |
| uptime | UptimeRobot (free tier) | `app.mehfoozghar.pk` health check every 5 min, `mehfoozghar.pk` (Webflow) health check; alerts to email + WhatsApp/Slack webhook |
| performance / web vitals | Vercel Web Analytics (free tier included with Pro) | Core Web Vitals against the <2s-on-3G NFR |
| database health | Supabase dashboard (built-in) | connection count, slow queries, storage usage — checked weekly, no separate tool needed at this scale |
| product analytics (optional) | Plausible ($9/mo) if/when the team wants funnel visibility beyond Vercel Analytics | booking funnel, application funnel |
| logs | Supabase Edge Function logs (built-in, 1–3 day retention on free/Pro **[verify retention window]**) + Vercel function logs | debugging; IDs only, no payload logging (policy, not just convention) |

No dedicated APM/tracing stack (Datadog-class) at MVP — Sentry +
Supabase's own dashboards cover a 2–4 person team's actual triage needs.
Revisit if on-call pain shows up.

## 6. incident response (lightweight)

- **Channel**: a shared WhatsApp/Slack group is the incident channel; no
  formal pager rotation at this team size. Sentry and UptimeRobot alerts
  post directly into it.
- **Severity** (informal, three levels):
  - **SEV1** — platform down, data exposure, or payments/verification data
    corrupted. All hands, fix or roll back immediately, notify affected
    users if data was exposed (legal/PECA posture per
    `feasibility-analysis.md` §4).
  - **SEV2** — a feature broken for many users (e.g., booking creation
    failing) but the platform is otherwise up. Fix same day.
  - **SEV3** — cosmetic or single-user issue. Normal backlog.
- **First response for a SEV1/2**: check Vercel deploy status → check
  Supabase project status page → check the last merged migration/deploy
  (most incidents are "we just shipped X") → roll back the Vercel
  deployment (one click) or revert the migration forward with a fix
  migration (never hand-edit prod schema, even under pressure).
  Rollback: Vercel keeps prior deployments one click away; Supabase
  migrations are forward-only in this setup (a broken migration is fixed
  by a new migration, not `git revert` against a live database).
  Video (Daily) and messaging (Resend/SMS) outages degrade gracefully by
  design (fallback link, in-app notification bell) — see `integrations.md`
  failure-mode sections; check those docs before assuming a platform
  outage.
- **Postmortem**: any SEV1, and any SEV2 that recurs, gets a short written
  note in `docs/` (what happened, why, what changes) — no formal template
  needed yet, but the habit of writing it down is required.

## 7. cost model — monthly run-rate

Aggregated from `tech-stack-decision.md` §decision-summary-table and
`integrations.md` §summary-table. MVP assumes Lahore-only launch, roughly
150 bookings + 150 interviews/month. 10x assumes the same mix at 10x
volume (multi-city, per feasibility §7 phase-2 trigger), not a different
product shape.

| line item | mvp (~launch scale) | 10x scale | notes |
|---|---|---|---|
| Webflow Premium | $25 | $25 | flat until CMS item/collection limits are hit (far above need) |
| Vercel Pro | $20 (1 seat) | $20–40 (2 seats + possible usage overage) | function execution/bandwidth overage possible at 10x **[verify against actual traffic]** |
| Supabase Pro | $25 | $25 + possible compute add-on | base Pro covers MVP; 10x may need a compute upgrade tier **[verify against actual DB size/connections]** |
| Daily.co | $0 (within 10k free participant-minutes) | ~$360–400 | ADR-07; volume discount negotiable at this tier |
| Resend | $0 (within free tier) | $20 | |
| Local SMS gateway | $10–30 | $100–300 | usage-based; **[verify rates with 2–3 providers at build time]** |
| Cloudflare Turnstile | $0 | $0 | |
| Sentry | $0 | $26 | Team tier once error volume exceeds free quota |
| UptimeRobot | $0 | $0 | |
| Analytics (optional Plausible) | $0 | $9 | Vercel Analytics free tier covers MVP |
| Domain (PKNIC, amortized) | ~$2 | ~$2 | |
| **software total** | **~$82–102/mo** | **~$590–830/mo** | wide range mostly driven by SMS + Daily.co volume |

Explicitly **not** in this table, and explicitly larger than it: HR/vetting
staff salaries (the actual dominant cost per `feasibility-analysis.md` §5),
NADRA per-verification fees once API-based (phase 2), payment gateway MDR
(phase 2, ~2% of transaction volume, not a fixed line). Software run-rate
stays a rounding error next to people costs at this scale — do not
over-optimize the software bill before the team is the bottleneck.

## 8. what this doc deliberately does not cover

- Load testing / capacity planning — premature before real traffic;
  Supabase Pro + Vercel scale well past MVP without tuning.
- Formal SOC2/compliance program — not needed at this stage; the security
  controls in `system-architecture.md` §7 are the substantive work, a
  certification is a later commercial decision.
- Multi-region failover — single-region (Singapore) is the right call at
  this scale (ADR-10); revisit only if uptime data demands it.
