# tech stack decision — mehfooz ghar

Produced by the Architecture Agent. Binding inputs: `docs/requirements.md`,
`docs/feasibility-analysis.md`, `docs/market-research.md`, and the hard
constraints in the July 2026 planning brief (not included) (Supabase
backend, low-code content surfaces, Daily.co video, phase-2 accommodation).

Each decision below is written ADR-style: context → decision → consequences →
rejected alternatives. Companion documents: `system-architecture.md`,
`supabase-plan.md`, `integrations.md`, `environments-and-operations.md`.

Facts marked **[verify]** were uncertain at writing time and must be
re-checked at build time. Pricing verified July 2026 is cited inline.

---

## adr-01: supabase as the entire backend

**Context.** The FYP report drifted between Firebase (ch. 4/5) and MongoDB
(ch. 8). The project owner has fixed Supabase as a hard constraint. The
product is relational to its core: workers ↔ applications ↔ verifications ↔
appointments ↔ payments ↔ reviews, with strict per-row access rules
(a client sees only their bookings) and an immutable audit trail.

**Decision.** Supabase provides the whole backend: Postgres (with Row Level
Security as the authorization backbone), Supabase Auth (email/phone +
password, OTP, custom role claims), Storage (documents and photos), Edge
Functions (privileged flows and third-party API calls), and Realtime
(notifications and dashboard status updates). No custom backend server
exists in the MVP. The Next.js app talks to Supabase directly via
supabase-js/PostgREST for RLS-safe CRUD, and to Edge Functions for
everything privileged. The exact split is defined in `supabase-plan.md`.

**Consequences.**
- Zero servers to operate; a 2–4 person team can run production.
- Authorization lives in one place (RLS policies in migrations), testable
  and reviewable, instead of scattered across API handlers.
- The Edge Function runtime (Deno, TypeScript) is the only "backend code";
  it holds all secrets (Daily API key, SMS gateway key, Resend key,
  service-role key).
- Vendor coupling to Supabase is accepted; mitigated because everything is
  standard Postgres + S3-compatible storage — exportable with `pg_dump` and
  bucket sync.
- Phase-2 needs (Verisys API, payment-gateway webhooks, WhatsApp) all fit
  Edge Functions; no exception to the "no custom server" rule is foreseen.
  The single case that could force one is phase-2 live surveillance media
  processing, and even that is better bought (Daily recordings) than built.

**Rejected.**
- *Custom Node/FastAPI backend*: more code, more ops, duplicates what
  PostgREST + RLS gives for free; forbidden by constraint anyway.
- *Firebase*: NoSQL data model fights the deeply relational domain;
  security rules are weaker than RLS for row-level marketplace logic.
- *MongoDB/Express*: same objection, plus self-managed ops burden.

---

## adr-02: webflow for the low-code content layer

**Context.** Constraint: marketing/content pages (landing, about,
how-it-works, trust-and-safety, pricing, blog) must be low-code — Webflow or
WordPress; Shopify only if commerce is needed. The site is the trust
storefront: it must look premium, load fast on 3G-class mobile, and be
editable by non-developers (founder/marketing) without a deploy.

**Decision.** **Webflow**, on the Premium site plan (post-May-2026 pricing:
$25/mo billed yearly, $39 month-to-month; includes 20,000 CMS items and 40
collections — far beyond need).

Rationale:
- Hosted, secured, CDN-backed out of the box. No plugin patching, no PHP
  hosting, no security babysitting — this matters for a team with zero
  spare ops capacity.
- Design quality ceiling is higher and more controllable than themed
  WordPress; the trust-first brand needs a sharp site.
- Built-in CMS collections cover blog, city pages, FAQ, and (optionally) a
  "featured muhafiz" showcase; the CMS API allows programmatic sync from
  Supabase if we ever want it (see ADR-03).
- Clean custom-code embeds for the few dynamic touches (e.g., a "search
  workers" box that deep-links into the app).

**Shopify is ruled out explicitly**: Mehfooz Ghar has no product catalog,
no cart, no checkout in MVP (payments are cash/transfer-recorded), and
phase-2 payments are booking-flow payments inside the custom app, not
storefront commerce. Every Shopify strength is dead weight here.

**Consequences.**
- ~$25/mo run cost; content edits need no engineer.
- Webflow hosts the apex domain; DNS split per ADR-04.
- Team must learn Webflow basics (low bar; templates acceptable).

**Rejected.**
- *WordPress*: cheaper (~$10–30/mo hosting) and more familiar to hires,
  but self-managed plugins/updates/security are a recurring tax, quality
  themes fight custom design, and the DB-sync story (custom plugin or REST
  writes) is *more* custom code than Webflow's CMS API, not less. Chosen
  against primarily on total cost of ownership for a tiny team.
- *Shopify*: no commerce catalog — wrong tool, see above.
- *Framer*: comparable to Webflow but weaker CMS API ecosystem and less
  Pakistani-agency familiarity for future handoff. **[verify]** if the
  team already has Framer skills, it is an acceptable substitute.

---

## adr-03: public worker directory renders in the custom app, not webflow cms

**Context.** The brief requires an explicit yes/no on serving the read-only
public worker directory/profile pages from the low-code tool, fed from the
database (e.g., Webflow CMS synced from Supabase via scheduled Edge
Function). FR-4 requires SEO-indexable directory and profile pages; UC-06
requires search/filter by subcategory, city/area, gender, rate range,
experience, rating, availability.

**Decision.** **No — the directory and worker profile pages are rendered by
the Next.js app** (server-rendered/ISR pages reading Supabase directly),
publicly accessible without login, at `app.mehfoozghar.pk/muhafiz/...`.
Webflow serves only static/marketing content.

Reasons the CMS-sync approach loses:
1. **Filtering.** UC-06's multi-facet filtering (rate ranges, rating,
   availability, area) is beyond native Webflow CMS filtering; the usual
   workaround (Finsweet-style client-side attribute filtering) breaks down
   past a few hundred items and cannot do availability logic at all.
2. **Freshness.** Ratings, availability windows, and suspension status
   change constantly. A sync pipeline (Edge Function cron → Webflow CMS
   API, 60 req/min rate limit) introduces staleness windows and a whole
   failure class (partial syncs, deleted-worker ghosts) for zero user
   benefit. A suspended worker must vanish from public view immediately —
   RLS-filtered SSR gives that for free.
3. **Conversion continuity.** The profile page's job is "book now" /
   "request interview", which are auth-gated app flows. Rendering profiles
   inside the app means one session, one design system, no cross-domain
   hop at the decisive moment.
4. **SEO is not sacrificed.** Next.js SSR/ISR pages with proper metadata,
   sitemap, and structured data are fully indexable. Subdomain vs. apex
   authority split is a real but minor cost at this scale (rankings will
   be driven by content and citations, not internal PageRank shuffling).

**Optional, non-blocking exception**: a nightly `sync-featured-workers`
Edge Function may push 6–12 curated profiles into a Webflow CMS collection
purely to decorate the landing page ("meet our verified muhafiz"), each
card linking into the app. This is a nice-to-have; cut it if time is short.

**Consequences.**
- The low-code boundary is crisp (ADR-04): Webflow = static trust content;
  everything data-driven = app.
- The design agent must make directory/profile pages fast on 3G
  (image optimization, pagination — NFR §6 performance).

**Rejected.**
- *Full Webflow CMS directory synced from Supabase*: loses on filtering,
  freshness, failure modes, and booking-flow continuity, per above.
- *Reverse-proxying app pages under the apex domain* (`mehfoozghar.pk/muhafiz/...`
  via Vercel rewrite in front of Webflow): best-possible SEO consolidation
  but puts a proxy in front of the marketing site and complicates two
  vendors' TLS/routing. Not worth it at MVP; revisit if organic search
  becomes the dominant channel.

---

## adr-04: domain and boundary layout

**Context.** Navigation and session state must cross the low-code/custom
boundary predictably.

**Decision.**
- `mehfoozghar.pk` and `www.mehfoozghar.pk` → **Webflow** (marketing:
  home, about, how-it-works, trust-and-safety, pricing, blog, contact).
- `app.mehfoozghar.pk` → **Next.js on Vercel** (everything else: public
  directory + profiles, signup/login, client/worker dashboards, booking,
  interviews, admin/HR panel at `app.mehfoozghar.pk/admin`).
- Every Webflow CTA ("Find a Muhafiz", "Apply as a Muhafiz", "Login")
  deep-links to the app subdomain. The app's logo links back to the apex.
- **Session state does not cross the boundary.** Webflow pages are fully
  anonymous; Supabase Auth sessions live only on `app.`. The marketing
  site never needs to know whether the visitor is logged in. (If a
  "logged-in? show Dashboard button" nicety is ever wanted, a tiny script
  checking a `logged_in=1` cookie set for `.mehfoozghar.pk` by the app is
  sufficient — cosmetic only, never authorization.)
- A separate admin domain is unnecessary; the admin panel is a role-gated
  route group inside the app.

**Consequences.** One DNS zone, two hosting vendors, zero shared runtime.
Either side can be replaced without touching the other.

**Rejected.** Single domain with path-based split (proxying, per ADR-03);
separate `admin.mehfoozghar.pk` deployment (extra deploy target, no
security gain over RLS + role-gated routes at MVP scale).

---

## adr-05: next.js + typescript + tailwind on vercel for the custom app

**Context.** The interactive product (auth, dashboards, booking, admin/HR
queue, video interviews) is custom-coded. The FYP team's background is
React. FR-4 needs SEO-indexable public pages; NFR §6 needs <2s directory
loads on 3G-class mobile, mobile-first responsive web, no native apps.

**Decision.** **Next.js (App Router) + TypeScript + Tailwind CSS,
deployed on Vercel** (Pro plan, $20/user/mo — Hobby prohibits commercial
use). Server components + ISR for the public directory/profiles; client
components for dashboards and the interview room. `@supabase/ssr` for
cookie-based auth across server/client. Component primitives from
shadcn/ui (copy-in, no runtime dependency) to keep UI consistent and fast
to build.

Rationale: SSR/ISR satisfies SEO + 3G performance in a way a SPA cannot;
built-in image optimization directly serves the <2s-on-3G NFR; the team's
React background transfers directly; Vercel preview deployments give the
4-agent/human pipeline a review URL per PR; largest hiring pool in
Pakistan for future maintainers.

**Consequences.**
- One framework covers public SEO pages and the auth-gated app — no second
  site generator.
- Vercel + Supabase is a well-trodden pairing; supabase-js works in both
  server and client components.
- Accept Vercel pricing growth risk; mitigated because Next.js also runs
  on any Node host if pricing ever turns hostile.

**Rejected.**
- *React + Vite SPA*: no SSR → weak SEO for FR-4 and slower first paint
  on 3G; would force a separate prerender layer. The simplicity gain is
  not worth losing the public-directory requirements.
- *Remix / TanStack Start*: capable, but smaller ecosystem and zero team
  familiarity advantage; Next.js is the boring, hireable choice.
- *SvelteKit*: same objection, stronger.
- *Native/Flutter apps*: explicitly phase 2 (P2-6); responsive web only.

---

## adr-06: rls-first authorization with jwt role claims

**Context.** Five roles (client, worker, admin, hr, owner) with sharply
different data rights; patient data is sensitive; requirements demand
row-level guarantees ("a client sees only their own bookings") and an
immutable audit trail.

**Decision.** Authorization is enforced **in the database via RLS on every
table, with the user's role embedded in the JWT** via a Supabase Custom
Access Token auth hook reading from `profiles.role`. Client code and even
Edge Functions are treated as untrusted-by-default: anything the browser
can do is bounded by RLS; anything privileged runs in an Edge Function
with the service-role key and its *own* explicit authorization check.
UI-level route gating (hiding admin pages) is UX, never security. Full
policy philosophy per table family: `supabase-plan.md`.

**Consequences.**
- Security reviews read one artifact: the migration files containing
  policies.
- No API layer can "forget a where clause" — the classic marketplace leak
  (client A reads client B's booking by ID) is structurally prevented.
- Policies must be tested (pgTAP or scripted policy tests in CI —
  `environments-and-operations.md`).
- Role changes require token refresh to propagate into the JWT; acceptable
  (roles change rarely; force re-login on role change).

**Rejected.**
- *App-layer authorization only (service-role from server routes)*: every
  query becomes trusted code; one missed check leaks patient data. RLS is
  cheaper insurance than discipline.
- *Separate roles tables consulted per-query without JWT claims*: extra
  join in every policy; the auth-hook claim is simpler and faster.

---

## adr-07: daily.co prebuilt for embedded video interviews

**Context.** Interview-before-hire is the product's clearest
differentiator. The FYP's "Google Meet API" plan was invalid (no
embeddable public API). The Analyst fixed Daily.co Prebuilt as the
default; swapping requires concrete cost/capability justification.

**Decision.** **Daily.co Prebuilt, embedded in the app's interview page.**
Confirmed — no swap justified. Pricing (verified July 2026): 10,000 free
participant-minutes/month, then $0.004/participant-minute; cloud recording
$0.0135/min; Prebuilt UI included on the free tier.

At MVP volume (~150 interviews/mo × ~2.2 avg participants × 30 min ≈
9,900 participant-minutes) the service is **effectively free**; at 10x
(~99,000 pm) it is ≈ **$360/mo** before volume discounts — still cheap
against the placement revenue those interviews represent, but large enough
that the swap-readiness below is kept deliberate.

Design (full detail in `integrations.md` and `system-architecture.md`):
private rooms created server-side per interview, per-participant meeting
tokens, expiry bound to the slot, recording off by default and gated on
logged in-call consent from both parties (PECA-aware, feasibility §4).

**Fallback of record**: a plain stored meeting link (Zoom/Google Meet URL
pasted by admin onto the interview record) — the schema keeps a
`meeting_url` field populated from Daily normally, so the fallback is a
data change, not a schema change.

**Rejected.**
- *Whereby Embedded*: similar product; pricing is room/seat-oriented and
  less granular at tiny volume **[verify]**; no capability advantage.
- *Jitsi (self-host) / 8x8 JaaS*: free/cheap at scale but self-hosting is
  real ops burden (TURN, scaling, TLS) that violates the no-ops posture;
  JaaS is the plan-B if Daily's 10x bill materializes and discounts
  disappoint.
- *Google Meet REST API*: cannot embed, cannot control external users'
  recording, requires Workspace accounts — the original invalid plan.

---

## adr-08: manual nadra verification now (two-method picker), swap-ready by design

**Context.** NADRA Verisys API access requires institutional onboarding
(Nishan portal), agreements, and per-verification fees — weeks-to-months
of lead time (feasibility §3). Verification is the brand promise and
cannot wait.

**Decision.** MVP verification is **human-in-the-loop**: applicant uploads
CNIC front/back + selfie + credentials; admin runs a NADRA identity check by
one of **two manual methods** and records the outcome. The two MVP methods are
the **NADRA online e-Verisys portal check** (`manual_everisys`) and the
**NADRA SMS-8009 identity check** (`sms_8009`) — the earlier single
`manual_nadra` value is retired in favour of these two so the record says
*which* manual check was actually run. The APP-25 verification recorder is
therefore a **method picker** (e-Verisys / SMS 8009), not a single fixed
method, and its options must match this enum exactly (Design APP-25).

The data model is API-shaped from day one: every check is a `verifications`
row with `method` (`manual_everisys` | `sms_8009` | `verisys_api` |
`esahulat_biometric` — plus `credential` | `reference` | `hr_interview` for
the non-identity vetting rows), `result`, `verifier_id`, `reference_no`,
`note`, `created_at` — insert-only. An applicant passes the identity gate on
**at least one NADRA-family row** (`manual_everisys`, `sms_8009`, or, later,
`verisys_api`) with `result = 'pass'`; healthcare applicants additionally
require a credential check row (PNC/council registration) in the vetting
checklist (schema §2.3). Phase 2 swaps the manual step for a `verify-cnic`
Edge Function calling Verisys (`method='verisys_api'`); the table, audit
trail, and admin UI do not change — only a new value on the same picker.

**Consequences.** Verification throughput scales with staff until the API
lands; the audit trail (FR-3) is identical across manual and API eras.

**Rejected.** *Blocking launch on Verisys API onboarding*: months of delay
for a check a human can do in minutes at launch volume. *Skipping
structured verification records ("verified" boolean on the worker)*:
destroys auditability and the phase-2 swap.

---

## adr-09: payment recording before payment gateway

**Context.** Stripe is unavailable in Pakistan; cash and bank transfer
dominate; gateway integration (Safepay/PayFast/JazzCash/Easypaisa) is
explicitly phase 2. The platform still must know who owes what commission.

**Decision.** MVP ships a **payments ledger, not a checkout**: each
completed booking gets a `payments` record (amount, method: cash /
bank_transfer / wallet_reference, optional proof upload, status), marked
paid by the worker, confirmed by the client, feeding an admin commission
ledger (rate configurable per service family). Gateway-shaped columns
exist from day one (`gateway`, `gateway_ref`, `gateway_status`, all
nullable) so phase-2 prepaid checkout writes into the same table, and a
`payment-webhook` Edge Function slot is reserved in `integrations.md`.

**Consequences.** Commission collection is an invoicing/ops process at MVP
(feasibility §5 — suspend workers for non-payment); the software's job is
an accurate, dispute-resistant record.

**Rejected.** *Launching with a gateway*: adds weeks, and cash-on-service
dominates early anyway. *No payment records at all*: forfeits the
commission ledger and the phase-2 upgrade path.

---

## adr-10: supabase region — singapore (ap-southeast-1)

**Context.** Supabase has no Pakistan region. Nearest candidates: Mumbai
(`ap-south-1`) and Singapore (`ap-southeast-1`).

**Decision.** **Singapore (`ap-southeast-1`).** Mumbai is geographically
closer, but two practical factors flip the call:
1. **Routing reality.** Pakistan–India direct peering is politically
   constrained and intermittently degraded; Pakistani traffic frequently
   reaches Mumbai the long way (via the Gulf or Singapore), eroding the
   nominal latency advantage. Karachi/Lahore → Singapore rides major
   submarine routes (SEA-ME-WE/AAE-1/PEACE-adjacent paths) with stable
   ~90–130ms **[verify with in-country probes at build time]**.
2. **Perception and continuity risk.** Hosting Pakistani citizens' CNIC
   scans and patient data in India is a needless trust and
   geopolitical-continuity liability for a brand named "Mehfooz" (safe).

~100ms to the DB is comfortably inside the <2s-on-3G budget because the
public pages are ISR-cached on Vercel's CDN and dashboard round-trips are
few per interaction. Vercel functions should be pinned to `sin1` to keep
server-render → DB hops local.

**Consequences.** Slightly higher raw latency than an ideal Mumbai path;
irrelevant after caching. Data residency: Pakistan's draft data law is not
in force and does not currently mandate localization **[verify before
launch — legal counsel item, standing/OPEN]**; Singapore is a defensible,
stable venue *for launch*. Analyst confirmed (2026-07-19, `feasibility-analysis.md`
**§4b**): the PDP Bill is cabinet-approved but stalled, and if it passes **as
drafted** its tiered localization ("critical" data on PK servers, "sensitive"
partly local) could put offshore CNIC/patient hosting out of compliance. This
`[verify]` therefore stays **open as a standing tracking item**, not closed.
Mitigation already in place: the sensitive-data isolation in the schema
(CNIC/patient fields, the `application-docs` bucket) is the seam that would make
a future partial-localization move *additive* rather than a re-platform.

**Rejected.** *Mumbai `ap-south-1`* (routing volatility + perception, per
above); *EU/US regions* (200ms+, no benefit).

---

## adr-11: single repository, minimal tooling

**Context.** 2–4 person team, one web app, one Supabase project, docs-first
pipeline already living in one workspace.

**Decision.** **One repository** (`mehfooz-ghar`) containing:

```
web/          → Next.js app (the entire custom product)
supabase/     → config.toml, migrations/, functions/, seed.sql, tests/
docs/         → this documentation set (already present)
.github/      → CI workflows
```

pnpm as package manager. **No monorepo framework** (Turborepo/Nx) until
there is a second app — a solo Next.js app plus a `supabase/` folder does
not need one. Webflow has no repo presence (it is a hosted artifact;
export a backup periodically **[operational note]**).

**Consequences.** One clone, one CI pipeline, migrations and app code
reviewed in the same PR. Refactor to workspaces only when a real second
package (e.g., a phase-2 mobile app sharing types) appears.

**Rejected.** *Polyrepo (app repo + infra repo)*: splits every feature PR
in two. *Turborepo from day one*: tooling before need.

---

## adr-12: environments — local, staging, production as separate supabase projects

**Context.** Options: Supabase preview branching (Pro feature, per-branch
compute billing) vs. discrete projects; the team is small and the data is
sensitive.

**Decision.** Three tiers:
- **local** — Supabase CLI (`supabase start`) per developer; migrations
  and seed data give a full stack offline.
- **staging** — a separate free-tier Supabase project + Vercel preview
  deployments; CI applies migrations here on merge to `main`.
- **production** — Supabase Pro project ($25/mo, Singapore) + Vercel
  production; deploys promoted from staging by tag/release.

Same migration files flow local → staging → prod; no schema change ever
hits prod except through a merged migration. **No production data in
staging, ever** — synthetic seed data only (CNIC images and patient data
must not leave prod; this is a privacy control, not a convenience call).

Preview branching is skipped for now: discrete projects are simpler to
reason about, free at staging tier, and avoid surprise per-branch billing.
Revisit when the team is large enough for parallel schema work.

**Consequences.** Full pipeline detail (CI/CD, secrets, backups) lives in
`environments-and-operations.md`. Cost: staging $0, prod $25/mo.

**Rejected.** *Branching-based previews* (billing + novelty over benefit
at this size); *single shared dev project* (developers trample each other;
no offline work).

---

## decision summary table

| layer | choice | monthly cost (mvp) | rejected |
|---|---|---|---|
| marketing/content | Webflow Premium | $25 (annual billing) | WordPress, Shopify, Framer |
| public directory + app | Next.js + TS + Tailwind on Vercel Pro | $20 | Vite SPA, Remix, native apps |
| backend | Supabase (Auth, Postgres+RLS, Storage, Edge Functions, Realtime), Singapore | $25 prod + $0 staging | custom server, Firebase, MongoDB; Mumbai region |
| video interviews | Daily.co Prebuilt | $0 → ~$40 | Whereby, Jitsi/JaaS, Google Meet |
| email | Resend (see `integrations.md`) | $0 → $20 | SES (setup cost), Mailgun |
| sms/otp | local PK gateway via HTTP API (see `integrations.md`) | ~$10–30 usage **[verify rates]** | Twilio (cost/deliverability to PK) |
| anti-abuse | Cloudflare Turnstile | $0 | reCAPTCHA (UX, PK reachability) |
| error tracking | Sentry free tier | $0 → $26 | self-hosted GlitchTip |
| uptime | UptimeRobot free | $0 | Better Stack paid |
| analytics | Vercel Web Analytics + Plausible optional | $0 → $9 | GA4 (privacy posture) |
| domain | `mehfoozghar.pk` (PKNIC) | ~$2/mo amortized **[verify]** | — |

Full run-rate tables (MVP and 10x): `environments-and-operations.md`.
