# mehfooz ghar — delivery roadmap

Owner: Analyst Agent. Maps the features in `requirements.md` to delivery
phases, consistent with the MVP-scope call in `feasibility-analysis.md` §7
and the phase-2 deferrals in `requirements.md` §5. Companion:
`go-to-market.md` (the 90-day pilot this roadmap must be buildable inside),
`pricing-and-unit-economics.md` (payment-gateway timing), and the
Architecture/System-Design/Design docs that implement each item.

**Guiding rule (feasibility §7):** build the
smallest thing that lets a real Lahore client hire a real vetted worker with
trust. Everything that is trust-substitutable at MVP (surveillance → GPS
check-in; live tracking → status stamps; gateway → cash recording; NADRA API
→ manual check) is deferred and its *schema shape reserved now* so phase-2 is
additive, never a rewrite.

Phases are scoped by dependency and risk, not fixed dates. MVP must be
live for `go-to-market.md`'s **P0 supply build (day −30)**; phase 2 follows
only after the 90-day pilot passes.

---

## phase 1 — MVP (trust-first marketplace, one city)

**Goal:** a Lahore client can browse verified workers, video-interview one,
book an hourly shift or request a permanent placement, track the shift, pay
(recorded), and rate — and an admin can vet workers into the directory with a
full audit trail. This is exactly the feasibility §7 "build first" list.

### 1a. foundation (build order 1–3, must land first)

| requirement | why phase 1 | implementing docs |
|---|---|---|
| FR-1 role-based auth (client/worker/admin-HR/owner) + email/phone + OTP | every other flow is gated on identity + role | schema `profiles`; ADR-06 RLS+JWT; APP-5/6/7 |
| FR-4 public category/subcategory directory + SEO-indexable worker profiles | the storefront; supply is worthless if undiscoverable | schema `categories`/`subcategories`/`worker_public_profiles`; ADR-03/05; APP-9/10/11/12 |
| Catalog seed (2 families, subcategories, Lahore) | directory needs taxonomy + launch city | schema `cities`/`categories`/`subcategories` |

### 1b. the vetting pipeline (the product's core promise — feasibility §3)

| requirement | why phase 1 | implementing docs |
|---|---|---|
| FR-2 worker application intake + document uploads, persisted independently of accounts | supply onboarding; UC-01's no-account-until-approval correction | schema `worker_applications`/`application_documents`; APP-8 |
| FR-3 admin verification workflow + immutable audit trail | the trust brand; **manual** NADRA/credential checks at MVP | schema `verifications` (append-only)/`admin_actions`; ADR-08; APP-25 |
| UC-12 admin application review → approve (creates account) / reject | turns applicants into bookable workers | ADR-08; APP-25; APP-23 (applicant status) |
| Healthcare credential gate (PNC/council) in the vetting checklist | feasibility §3: matters more than CNIC for healthcare | schema `verifications.method='credential'`; APP-25 conditional recorder |

### 1c. discovery, hiring & the differentiator

| requirement | why phase 1 | implementing docs |
|---|---|---|
| FR-5 search + multi-facet filters (subcategory/city/gender/rate/experience/rating/availability) | UC-06; the discovery core | ADR-03 (app-rendered, not CMS); APP-11 |
| FR-6 appointment lifecycle (requested→accepted/rejected→in-progress→completed→rated) + notifications each transition | UC-07; the primary hourly-hire flow | schema `appointments` + state-machine trigger; APP-13/18/20 |
| FR-9 in-app video interviews (Daily.co Prebuilt), room bound to interview record | **the single clearest differentiator** (market-research §positioning) — cheap to build, leads marketing | ADR-07; schema `interviews`/`consents`; APP-17 |
| FR-7 permanent-staff request lifecycle (submitted→…→placed/closed) | UC-08; the **profit engine** (pricing §4) — not a phase-2 afterthought | schema `permanent_staff_requests`/`_candidates`; APP-14/27 |
| FR-8 special-job request lifecycle | UC-09; low cost, completes the three hiring channels | schema `special_job_applications`; APP-15/27 |

### 1d. trust, execution & money (MVP-substituted where feasibility said so)

| requirement | why phase 1 | implementing docs |
|---|---|---|
| FR-13 shift status timeline with GPS-stamped check-in/out (browser geolocation) | **MVP substitute** for live tracking (feasibility §2) — cheap trust signal | schema `shift_events`; UC-14; APP-18/22 |
| FR-10 ratings/reviews + admin moderation (hide, not pre-approve) | UC-11; the review wall that makes the directory convert (`go-to-market.md` P0) | schema `reviews` + rating-aggregate trigger; APP-19/28 |
| FR-12 payment **recording** (cash/transfer) + admin commission ledger | **MVP substitute** for a gateway (feasibility §5; Stripe unavailable, cash dominates) | schema `payments`/`commission_rates`/`commission_ledger`; ADR-09; APP-18/22/28 |
| FR-11 notifications: in-app + email; SMS for booking confirmations + OTP | UC-07 needs both parties notified at every transition | schema `notifications`; APP S-1 |
| FR-14 admin CRUD over workers + categories/subcategories; suspend/terminate with reason | FR-14; ops control + trust enforcement (suspend removes from directory via RLS) | schema `worker_profiles.status`/`admin_actions`; APP-26 (workers) + **category admin (see cross-role gap)** |
| FR-15 client + worker dashboards | UC home base | APP-16/20 |
| UC-13 worker profile & availability management | supply self-service after approval | schema `worker_profiles`/`availability_windows`/`worker_service_areas`; APP-21 |
| UC-15 payment recording (worker marks paid, client confirms) | closes the booking + feeds commission ledger | schema `payments`; APP-18/22 |

### 1e. MVP-supporting infrastructure (from tech-stack-decision)

Marketing/content site (Webflow, ADR-02), single repo + 3 environments
(ADR-11/12), Singapore region (ADR-10), Cloudflare Turnstile anti-abuse,
Resend email, local SMS gateway, Sentry/UptimeRobot. Non-functional bars:
<2s directory on 3G, RLS on every table, sensitive-data encryption + consent
capture, immutable audit trails (requirements §6).

**MVP explicitly EXCLUDES** (deferred below, but their schema shapes are
reserved now so phase 2 is additive): live surveillance, live route tracking,
payment gateway/wallets, NADRA API, recommendation engine, native apps, full
Urdu localization, WhatsApp automated notifications.

---

## phase 2 — trust & payments deepening (post-pilot-pass)

Triggered only after the 90-day pilot meets `go-to-market.md` §6 pass
criteria. Ordered by pilot-learned pain, not by requirements numbering. Every
item lands on schema/architecture seams already reserved in MVP.

| requirement | rationale for phase-2 timing | reserved seam |
|---|---|---|
| **P2-3 payment gateway** (Safepay/PayFast → JazzCash/Easypaisa), prepaid bookings, auto commission split, worker payouts | **highest phase-2 priority** — fixes cash-economy commission leakage (pricing §5d) and reduces disintermediation (risk #3). Deferred only because cash dominates early and it adds weeks. | `payments.gateway*` columns nullable from day one; `payment-webhook` Edge Function slot reserved (ADR-09) |
| **P2-4 NADRA Verisys API** + e-Sahulat biometric for healthcare | deferred purely by NADRA institutional onboarding lead time (weeks–months via Nishan portal, feasibility §3), not by choice — start onboarding *during* MVP so the API is ready when this phase opens | `verifications.method='verisys_api'/'esahulat_biometric'` already in enum; `verify-cnic` function swaps the manual step, no UI/schema change (ADR-08) |
| **P2-2 live route tracking** (worker app / background GPS) | needs a worker mobile app + background location — disproportionate for MVP; GPS check-in (FR-13) is the interim trust signal | `shift_events` sits beside a future `location_pings` table additively (schema §5.2) |
| **P2-7 worker online-status / activity indicators** | nice-to-have discovery signal; not needed to transact | additive column/table on `worker_profiles` |
| **P2-5 "most suitable Muhafiz" recommendations** | MVP ships filters + sort (APP-11); a reco engine needs booking/rating data the pilot generates first — build once there's data to learn from | ranks the same `worker_public_profiles` the directory already serves |

---

## phase 3 — the sensitive & the scaled (post product-market-fit)

The highest-risk and highest-investment items, gated on a proven single-city
model and, for surveillance, on legal counsel + the incoming data-protection
law (feasibility §4).

| requirement | rationale for phase-3 timing | reserved seam |
|---|---|---|
| **P2-1 live surveillance + session recording of shifts** (opt-in, 3-party recorded consent, 30-day retention, deletion on request) | was the report's headline MVP feature; deferred hardest for **cost, battery/data, and PECA/consent/patient-privacy risk** (feasibility §2/§4). Only build if clients actually demand it and counsel clears it. | `recordings` table reserved (no MVP writer); `consents` table already multi-party via `reference_type/id`; separate from interview recording by design (schema §7.3) |
| **P2-6 native mobile apps** | MVP is responsive web (feasibility §7); native only when scale/retention justifies the second codebase | single-repo → workspace refactor when a real second package appears (ADR-11) |
| **P2-6 full Urdu localization (RTL)** | MVP is English-first with Urdu key phrases + RTL-ready design; full localization is a content+QA investment for scale | `profiles.language_pref` + RTL-ready design system reserved now |
| **Multi-city expansion** (Karachi, Islamabad/Rawalpindi) | gated on a passing Lahore pilot (`go-to-market.md` §1) — do not multiply supply-build cost across cities before the model is proven | `cities.is_launched` flag flips per city; no schema change |
| Corporate accounts / featured listings / repeat-client subscriptions (feasibility §5 "later" revenue) | new revenue lines to layer once the core two-sided flywheel spins | additive |

---

## consistency check against feasibility & requirements

- Every MVP item above is in feasibility §7's "build first" list or its
  explicit MVP substitutions; nothing feasibility flagged as defer-to-phase-2
  is placed in phase 1.
- Every phase-2/3 item maps 1:1 to a `requirements.md` §5 P2 item, with the
  *reason* it's deferred (cost, risk, lead time, or data-dependency) stated —
  not deferred arbitrarily.
- **Permanent placement (FR-7) is deliberately MVP**, not deferred, despite
  being ops-heavy: it is the profit engine (pricing §4) and a core
  differentiator (both hiring modes, market-research §positioning). This is
  the one place the roadmap leans *into* operational cost at MVP, and it's a
  conscious call, not an oversight.
- **The interview flow (FR-9) is MVP**, not deferred, despite being "extra":
  it is the cheapest, clearest differentiator and the demand hook
  (`go-to-market.md` §3a). Cutting it to save time would remove the reason to
  choose Mehfooz Ghar over ConsidraCare/Mauqa.
