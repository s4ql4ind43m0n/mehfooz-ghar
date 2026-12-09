# mehfooz ghar — feasibility analysis

Prepared by the Analyst Agent from the 2023 FAST-NU FYP report
(the 2023 FYP report; not included, see `docs/ORIGINAL_PROJECT.md`) plus current (2026) market and
regulatory research. Companion documents: `docs/market-research.md`,
`docs/requirements.md`, and the downstream briefs in the July 2026 planning briefs (not included).

---

## 1. market feasibility

**Verdict: viable, with a real and growing gap — but the two service families
(healthcare vs. domestic staffing) have very different competitive landscapes.**

- Demand drivers are real and were correctly identified in the FYP report:
  Pakistan's elderly population (~6% in the 2019 Karachi study cited in the
  report, projected to roughly triple by 2050), a growing dual-income urban
  middle class, post-COVID preference for home services, and chronic
  under-supply of hospital beds and trust in hospital hygiene.
- The **home-healthcare side is no longer empty**. Since the 2023 report,
  organized players exist: ConsidraCare (nurse/attendant shifts at
  PKR 3,000–6,000 per 12-hour shift/day in Lahore), Sehat Kahani home
  healthcare plans, Chughtai Lab home nursing, Plancare, and homecare
  providers listed on oladoc. See `docs/market-research.md` for details and
  sources. These are mostly **agency-model** operators (they employ or
  contract the staff), not open two-sided marketplaces.
- The **domestic-staffing side** is fragmented: Mauqa Online (~PKR 300/hour,
  NADRA-vetted hourly help in Islamabad/Rawalpindi/Lahore), plus many
  low-tech placement agencies (PDSP, Domestica, "Maids in Pakistan" style
  sites) that operate on phone calls and one-time placement fees.
- **The gap Mehfooz Ghar can own**: a single trust-first platform that spans
  both families, with (a) transparent worker profiles, ratings and verified
  credentials visible *before* hiring, (b) client-run video interviews before
  commitment, and (c) both hourly/temporary bookings and permanent
  placements. No current Pakistani player combines all three. GharPar proved
  the "verified professional comes to your home, platform takes a cut" model
  works in Pakistan (beauty vertical, ~1,000 workers, five cities).
- Realistic caution: customer acquisition in this category is trust- and
  word-of-mouth-driven; expect long sales cycles for healthcare clients and
  heavy reliance on the supply side (recruiting credentialed nurses) being the
  actual bottleneck, not software.

## 2. technical feasibility

**Verdict: the core product (profiles, search, booking, dashboards, reviews)
is straightforward. Two features in the report were hand-waved and must be
re-scoped: video conferencing and live surveillance.**

### realistic for MVP
- Auth, role-based accounts (client / worker / admin-HR), worker application
  forms with document upload, admin verification queue, category/subcategory
  browsing, search and filters, worker profile pages, appointment booking with
  accept/reject, permanent-staff request form, special-job form, ratings and
  reviews, notifications. All standard CRUD + storage; Supabase covers it.

### hand-waved in the report — corrections
- **"Google Meet API" does not exist as an embeddable product.** The report
  itself quietly admits this in section 5.7.5 ("Google Meet does not provide a
  direct API") and falls back to admin-generated meet links. Google's Meet
  REST API (via Google Workspace) can create meeting spaces server-side but
  cannot embed the call in your app, cannot control recording for external
  users, and requires Workspace accounts. **Recommendation: use Daily.co
  Prebuilt embedded video for the online-interview feature** — drop-in
  `<iframe>`/JS embed, per-minute pricing with a free tier, built-in cloud
  recording, no accounts needed for participants. Acceptable alternatives, in
  order: Whereby Embedded (similar model), Jitsi Meet (free, self-host or 8x8
  JaaS, more ops burden), or — as a zero-code phase-0 fallback — scheduled
  plain Google Meet/Zoom links stored on the appointment record (exactly what
  the FYP actually shipped). The architecture agent should default to Daily.co
  and may only fall back to stored meeting links if budget forces it.
- **Live surveillance + session recording is not an MVP feature.** The
  report's design (worker's phone camera streams the shift, client watches
  live, recordings stored) is technically possible (it is just a long video
  call) but: continuous mobile streaming murders battery and data on worker
  devices, storage/bandwidth costs are significant, and — far more important —
  it is a consent, labor-rights, and patient-privacy minefield (recordings
  will inevitably capture patients in states of undress, medical procedures,
  and household members who never consented). **Defer to phase 2 as a
  strictly opt-in feature requiring recorded consent from the worker, the
  client, and the patient/household, with defined retention limits.** For MVP,
  substitute cheaper trust mechanisms: check-in/check-out with GPS stamp,
  shift logs, and ratings.
- **Route tracking (Google Maps live tracking)**: feasible (Maps SDK +
  worker-app location pings) but requires a worker mobile app with background
  location, which is disproportionate effort for MVP. Substitute for MVP:
  worker taps "on my way" / "arrived" statuses with timestamps and a static
  map of the booking address. Full live tracking is phase 2.
- **Report's proposed stack drifted** (Firebase in ch. 4/5, MongoDB in ch. 8).
  Ignore both; the platform decision is Supabase (Postgres) per project
  constraints — see the July 2026 planning brief (not included).

## 3. operational feasibility

**Verdict: the vetting pipeline is the product's core promise and is
operationally real — but it is a human-in-the-loop process, not an API call.**

- **NADRA verification is a genuine B2B service.** NADRA offers Verisys /
  e-Verisys (web + API CNIC/NICOP/POC verification for institutions and SMEs)
  and biometric verification (BVS, and citizen-facing verification through the
  e-Sahulat franchise network). Institutional onboarding now runs through
  NADRA's Nishan Pakistan portal (launched 2025). Practical implications:
  - Getting API access requires registering the company as an institution
    with NADRA, agreements, and per-verification fees. This takes weeks to
    months, not days.
  - **MVP approach**: workers upload CNIC front/back photos + a selfie; admin
    manually runs e-Verisys (or, pre-registration, uses SMS 8009 / manual
    checks) and marks the profile "verified" with an audit note. Design the
    schema so a `verifications` record with method, verifier, and timestamp
    exists from day one; swap the manual step for the Verisys API later.
  - Biometric (fingerprint) verification via e-Sahulat kiosks can be a phase-2
    requirement for healthcare workers.
- **HR interview step**: already human — HR reviews documents, interviews the
  applicant (video), and approves account creation. This scales linearly with
  staff; fine for launch volumes.
- Credential checks for medical staff (PNC registration for nurses,
  physiotherapy council registration, etc.) should be added to the vetting
  checklist — the report omitted this and it matters more than CNIC checks
  for the healthcare family.
- Operations also needs: worker no-show/replacement process, complaint and
  incident escalation, and a payments-reconciliation process (see §5).

## 4. legal / regulatory notes

Not legal advice; the owners should retain Pakistani counsel before launch.

- **Healthcare-adjacent liability.** The platform must position itself as an
  *introduction/staffing marketplace*, not a healthcare provider, or it may
  fall under provincial Healthcare Commission licensing (Punjab/Sindh/Islamabad
  healthcare commissions regulate healthcare establishments and require
  patient-record confidentiality). Contracts must define worker status
  (independent contractor vs. employee — the report says workers are
  "employed by the company," which triggers employer liability, EOBI/social
  security questions, and vicarious liability for worker negligence; a
  contractor marketplace model reduces this but weakens the "our vetted
  staff" promise). Flag this as an explicit owner decision.
- **Patient data is sensitive data.** Booking forms collect patient name,
  age, and diseases. Pakistan currently has **no comprehensive data
  protection law in force** — the Personal Data Protection Bill (2023 draft,
  cabinet-approved as the 2025 Act draft) has not passed Parliament as of
  mid-2026 — but it is expected, is GDPR-flavored (sensitive-data consent,
  localization pressure), and provincial healthcare regulations already
  require patient-record confidentiality. Build to the draft law's standard
  now: explicit consent, minimum collection, encryption at rest, role-based
  access, deletion on request.
- **PECA (Prevention of Electronic Crimes Act), as amended Jan 2025**,
  criminalizes unauthorized data access and interception and now has a
  dedicated enforcement agency (NCCIA). Session recording without all-party
  consent risks exposure under interception/privacy provisions — another
  reason surveillance must be consent-gated and deferred.
- **Recording consent**: for interviews and any phase-2 surveillance, obtain
  explicit in-product consent from every participant before recording starts,
  show a recording indicator, and log the consent.
- Standard items: terms of service, worker code of conduct, client agreement,
  insurance exploration (public liability / medical malpractice riders are
  rare in Pakistan but agencies like ConsidraCare advertise supervision as a
  substitute trust signal).

### 4a. data-retention windows (recommended defaults — confirm with counsel)

Answering Architecture's inbox question (2026-07-19): the retention **shape**
in `architecture/security-and-privacy.md` §7 (scrub-vs-preserve-vs-hard-delete,
append-only audit exempt from deletion, anonymize-in-place for
counterparty-linked rows) is **confirmed consistent** with this section's
legal posture. What §7 deliberately left as `[verify]`/counsel items are the
concrete *durations*. We record **recommended default windows now** — so
downstream build work is not blocked on legal — explicitly marked as planning
defaults to ratify (not invent) with counsel before launch:

| data | recommended default window | basis |
|---|---|---|
| CNIC / certificate images, CNIC number, application PII | keep while worker active; **+12 months** after termination, then hard-delete/scrub (absent a legal hold) | vetting-audit need vs. minimum-collection; **[verify w/ counsel]** |
| Patient snapshot on bookings (name/age/notes) | **24 months** after the booking, then redact | dispute/accounting window — **but** provincial healthcare-record rules may mandate longer for healthcare bookings; **[verify w/ counsel — possible multi-year floor]** |
| Contact PII (`profiles`) | active life of account; scrub within **30 days** of a verified deletion request | draft-PDP "deletion on request" |
| Interview recordings | not routinely retained (off by default); if ever stored, **30 days** then sweep | PECA/consent minimization (§3 of security doc) |
| Payment proofs / financial records | retain for the **statutory financial-records window (commonly ~6 years in PK)**, then hard-delete | tax/accounting law — **[verify w/ counsel]** |
| Audit trail (`verifications`, `admin_actions`, `commission_ledger`, `consents`) | **retained indefinitely**, PII scrubbed on deletion but the event record kept | append-only governance; §7 stance |
| Operational logs (Edge/Vercel) | **1–3 days** | already set (security doc §5) |

These are defaults to *ratify*, not final legal determinations. The one to
watch is the patient-snapshot window: a healthcare-record retention rule could
override the 24-month default upward — do not hard-code deletion below whatever
counsel confirms.

### 4b. data localization / ADR-10 (Singapore hosting) — NOT resolved pre-launch

Architecture also asked whether the ADR-10 `[verify]` (Singapore hosting of
CNIC/patient data) is resolved. **It is not — keep it open.** Current position:

- **Acceptable for launch.** Pakistan has **no in-force data-localization
  requirement** as of mid-2026 — the Personal Data Protection Bill (the
  2025 draft) has been cabinet-approved but has **not passed Parliament**, and
  reporting notes it is stalled partly *because* of business resistance to its
  localization provisions. So Singapore hosting breaks no current law, and the
  ADR-10 rationale (keep Pakistani citizens' data out of India) stands.
- **But it is a live future risk, not a closed question.** The draft Bill's
  cross-border regime is **tiered**: "critical personal data" would have to be
  processed **only on servers inside Pakistan**, and "sensitive personal data"
  would require certain components held locally. Our CNIC images/numbers and
  patient health data are exactly the kind of data that could fall into the
  sensitive/critical tiers. **If the Bill passes substantially as drafted,
  offshore (Singapore) hosting of that data may become non-compliant** and
  force a data-residency change or a Pakistan-local store for the sensitive
  subset.
- **Action:** keep ADR-10's `[verify]` open as a standing counsel item; track
  the Bill's progress; and note that the schema already isolates the sensitive
  subset (CNIC/patient fields, `application-docs` bucket) — which is the seam
  that would make a future partial-localization move additive rather than a
  re-platform. Filed back to Architecture.

## 5. financial feasibility

**Verdict: the commission model works on paper; payment collection is the hard
part because Pakistan is cash-heavy and Stripe is unavailable.**

- **Revenue model (recommended):**
  - Temporary/hourly bookings: 15–20% platform commission (Mauqa charges
    ~PKR 300/hr retail; GharPar keeps ~30%; healthcare shifts at
    PKR 3,000–6,000/day give commission room of PKR 450–1,200/day).
  - Permanent placements: one-time placement fee (recommend 50% of first
    month's salary, industry-typical for Pakistani staffing agencies) and/or
    a monthly management fee if payroll runs through the platform.
  - Later: featured worker listings, subscription plans for repeat clients,
    corporate accounts (offices hiring assistants/housekeeping).
- **Payment rails in Pakistan:**
  - **Stripe is not available in Pakistan** (cannot incorporate a Stripe
    account there). Do not plan around it.
  - Real options: **JazzCash** and **Easypaisa** merchant/online payment
    gateways (both have documented APIs, sandboxes, and WooCommerce-style
    plugins; ~2% MDR typical), local aggregators (Safepay, PayFast Pakistan,
    Simpaisa) that bundle wallets + cards + bank transfer behind one API,
    plus 1Link/1BILL bank transfer, and IBFT.
  - **Cash-on-service will dominate early** — accept it. MVP: bookings record
    an agreed price; payment is cash or direct transfer, marked
    paid/unpaid by the worker and confirmed by the client; the platform
    invoices workers for commission (or holds it from placement fees).
    Phase 2: integrate one aggregator (Safepay or PayFast) for prepaid
    bookings and automatic commission split.
- **Cost side**: Supabase (free tier → ~$25/mo Pro), Daily.co video
  (free tier ~10k participant-minutes, then per-minute), Webflow/WordPress
  hosting (~$20–30/mo), NADRA per-verification fees, domain/SMS costs
  (SMS OTP via local providers, e.g., Telenor/Jazz SMS gateways — budget
  per-message), and the dominant cost: HR/vetting staff salaries. Software
  run-rate under $150/month at MVP scale; people costs dwarf it.

## 6. risks and mitigations

| # | risk | likelihood | impact | mitigation |
|---|------|-----------|--------|------------|
| 1 | Supply-side shortage: not enough credentialed nurses/workers join | high | fatal | Recruit supply before demand launch; partner with nursing schools/agencies; keep worker take-rate high (GharPar's 70% precedent); fast payouts |
| 2 | A serious incident (theft, abuse, patient harm) by a "verified" worker destroys the trust brand | medium | fatal | Rigorous vetting checklist incl. PNC registration + references; incident-response SOP; insurance exploration; contracts limiting liability; ratings enforcement |
| 3 | Disintermediation: client and worker meet once, then transact off-platform | high | high | Value on-platform (replacement guarantee, dispute support, verified reviews); placement-fee model for permanent hires (charge upfront, so leakage is priced in) |
| 4 | Payment collection failure / commission leakage in a cash economy | high | medium | Placement fees prepaid; commission invoicing with service suspension for non-payment; move to prepaid wallet bookings in phase 2 |
| 5 | Regulatory: healthcare commission licensing or the incoming data-protection law imposes obligations | medium | medium | Marketplace (not provider) positioning; build consent + data-minimization now; retain counsel |
| 6 | Surveillance/recording feature creates PECA/privacy exposure | medium (if built) | high | Defer to phase 2; all-party recorded consent; retention limits; make it opt-in per booking |
| 7 | Video-call vendor cost or availability (Daily.co pricing, network quality on Pakistani mobile data) | low | low | Prebuilt embed is swappable (Whereby/Jitsi); fallback to plain meeting links |
| 8 | Competitor (ConsidraCare, Mauqa) expands into the combined space first | medium | medium | Speed to MVP; differentiate on the interview-before-hire flow and dual service families |
| 9 | Worker classification dispute (employee vs. contractor) | medium | medium | Explicit contractor agreements at MVP; legal review before "employed by the company" language is used anywhere |

## 7. mvp scope recommendation

**Build first (MVP, ~launchable in one city — Lahore):**
1. Marketing/landing site + content pages (low-code: Webflow or WordPress).
2. Client signup/login; worker application form with CNIC + credential
   uploads (Supabase Auth + Storage).
3. Admin/HR dashboard: application review queue, manual NADRA-check
   recording, approve/reject → worker account creation.
4. Category → subcategory → worker directory with search/filter and public
   worker profiles (ratings, experience, verified badge, hourly/daily rate).
5. Appointment booking (temporary/hourly) with worker accept/reject and
   client + worker dashboards.
6. Online interview: Daily.co Prebuilt embedded room attached to an
   accepted interview appointment (fallback: stored meeting link).
7. Permanent-staff request form and special-job application form → admin
   queues.
8. Ratings/feedback after completed bookings.
9. Payments: cash/bank-transfer recording only (no gateway); commission
   ledger for admin.
10. Notifications: email + SMS OTP/alerts for booking lifecycle.

**Defer (phase 2+):**
- Live surveillance and session recording (opt-in, consent-gated).
- Live route tracking / worker mobile app with background GPS (MVP uses
  "on my way / arrived / checked out" statuses).
- Payment gateway integration (Safepay/PayFast → JazzCash + Easypaisa +
  cards) and automated commission splits / wallets.
- Automated NADRA Verisys API integration (after institutional onboarding
  via Nishan portal); e-Sahulat biometric verification.
- Native mobile apps (MVP is responsive web).
- Recommendation engine ("most suitable Muhafiz"); MVP ships filters only.
- Multi-city expansion, Urdu full localization (MVP: English UI with Urdu
  key phrases; design must be RTL-ready — see design brief).
