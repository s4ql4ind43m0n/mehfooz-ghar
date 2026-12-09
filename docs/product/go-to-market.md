# mehfooz ghar — go-to-market plan (Lahore-first, 90-day pilot)

Owner: Analyst Agent. Companion documents: `feasibility-analysis.md`
(risk #1 is supply-side shortage), `market-research.md` (competitor rates
and channels), `pricing-and-unit-economics.md` (the numbers this plan
must hit), `roadmap.md` (what is buildable when).

**The one thing this document exists to say:** Mehfooz Ghar's binding
constraint is *supply, not demand or software*. Every competitor that
matters (ConsidraCare, Mauqa) is supply-constrained too. The launch must
recruit and verify workers **before** it spends a rupee acquiring clients,
because an empty directory converts nobody and a bad first booking (no-show,
unvetted worker) destroys the trust brand permanently. This is a
**supply-first, single-city, single-neighborhood-cluster** launch.

---

## 1. why Lahore, why one cluster first

- **Lahore is where the healthcare competition already validated demand.**
  ConsidraCare is Lahore-centered; Chughtai Lab homecare operates Lahore;
  oladoc lists Lahore homecare. The paying customer exists and is already
  being served expensively and opaquely — our wedge (transparent profiles +
  interview-before-hire) lands hardest where buyers already understand the
  category.
- **Do not launch "Lahore" — launch 3–5 adjacent affluent neighborhoods.**
  Recommended initial cluster: **DHA (Phases 1–6), Gulberg, Cantt, Model
  Town, and Bahria Town**. Rationale: dual-income middle/upper-middle
  households (demand), geographic density so a worker's travel time between
  jobs is short (supply economics), and word-of-mouth travels fast inside
  these closed social networks (cheap demand growth). A worker who serves
  DHA + Gulberg can take two shifts a day; a worker split across Lahore
  cannot. Density is a supply-utilization lever, not just a demand one.
- Karachi and Islamabad/Rawalpindi are `is_launched = false` in the `cities`
  table until the Lahore cluster proves the unit economics in
  `pricing-and-unit-economics.md`. No second city until a passing 90-day
  pilot.

### 1a. confirmed Lahore `city_areas` launch list (2026-07-19)

The 17-area Lahore set in `system-design/seed-data.md` §2 is **confirmed as the
launch area vocabulary** — every entry is a real, well-known Lahore
residential/commercial area (DHA, Gulberg, Model Town, Johar Town, Bahria
Town, Wapda Town, Garden Town, Faisal Town, Allama Iqbal Town, Cantt,
Township, Samanabad, Shadman, Muslim Town, Valencia, Askari, Walled City),
verified against current Lahore neighbourhood references. Keep all 17 in the
dropdown so a client or worker anywhere in Lahore can self-identify.

Two things to keep straight — the **area vocabulary** (what a user can pick)
is broader than the **pilot service zone** (where ops actually operates):

- **Pilot core service zone** = the affluent/dual-income demand-and-density
  cluster in §1: **DHA (Phases 1–6), Gulberg, Cantt, Model Town, Bahria
  Town**, extended in P1–P2 to the adjacent middle-class belt (Johar Town,
  Wapda Town, Garden Town, Faisal Town, Model Town, Allama Iqbal Town). This
  is where supply recruiting (§2) and demand spend (§3) concentrate.
- **Lower-priority-for-pilot areas** stay *selectable* but are not marketing
  or ops targets at launch: **Walled City (Androon Shehr)** (dense low-income
  old city — off-thesis for a premium home-services pilot) and **Cantt /
  Askari** (military-controlled access can complicate worker entry — keep, but
  ops should note the access nuance). None are removed from the vocabulary;
  this is a *where-we-spend* call, not a *what-we-list* call.

Whether the operational coverage is even tighter than this at day 0 is an
ops-team call; the vocabulary above is approved and the seed needs no change.
The list is intentionally not exhaustive — new areas are additive
`city_areas` rows, no code change.

---

## 2. supply-side acquisition (the #1 job)

The goal for the pilot is a **verified, live directory of 60–100 workers**
across both service families before any paid demand push — enough that every
subcategory a client browses has at least a few real, bookable profiles
(APP-10's "Coming soon in Lahore" empty state is acceptable for a few niche
subcategories, fatal if it is the norm).

### 2a. healthcare supply channels (harder, higher-value)

Credentialed healthcare workers are the scarce, defensible supply. Priority
order:

1. **Nursing schools and colleges in Lahore** — direct pipeline to
   new-graduate and final-year nurses seeking flexible income. Targets:
   Lahore School of Nursing (UHS-affiliated), Shalamar Nursing College,
   Services Institute of Medical Sciences nursing programs, INMOL, Mayo
   Hospital School of Nursing, and private nursing colleges. Offer:
   verified-profile onboarding drives on campus, a "flexible shifts around
   your job/studies" pitch, and being listed as a placement partner.
2. **Pakistan Nursing & Midwifery Council (PNC) register** — the credential
   source of truth. Use PNC registration both as the vetting gate
   (feasibility §3 requires it for healthcare workers) *and* as a recruiting
   filter: PNC-registered nurses are exactly the supply we want and can be
   reached through nursing associations and alumni groups.
3. **Attendant / caregiver training institutes** — for the non-nurse
   healthcare roles (health companions, medical attendants, caregivers) that
   ConsidraCare staffs at PKR 3,000–4,000/shift. These workers are more
   numerous and faster to onboard than nurses.
4. **Hospital moonlighting networks** — nurses and attendants already
   employed who want extra shifts. Reached via ward-level word of mouth and
   nursing WhatsApp groups; the highest-quality, hardest-to-source segment.
5. **Physiotherapy / speech-therapy clinics** — freelance therapists seeking
   home-visit clients.

### 2b. domestic-staff supply channels (easier, higher-volume)

1. **Existing domestic-staff placement agencies as supply partners, not just
   competitors.** PDSP, Domestica, and neighborhood-level maid agencies
   already hold rosters of vetted maids, cooks, and housekeepers. Offer them
   a channel-partner deal: list their workers on the platform, we handle the
   digital trust layer and client acquisition, they keep a referral cut of
   the placement fee. This converts the fragmented incumbency (market-research
   §"traditional agencies") from a competitor into a supply firehose and is
   the single fastest way to fill the domestic directory.
2. **Referral incentives from onboarded workers** — domestic workers travel
   in tight referral networks (relatives, same-village networks). A cash
   referral bounty (see 2c) compounds fastest here.
3. **Community and mosque/union noticeboards, and Facebook groups** for
   domestic workers in the target neighborhoods.
4. **Mauqa's own model as a recruiting cue** — Mauqa proved NADRA-verified
   hourly domestic workers will join a platform in Lahore; the same worker
   pool is addressable, differentiated by our permanent-placement upside
   (a maid can get a full-time placement, not just hourly gigs).

### 2c. referral incentives (worker-side)

- **Worker→worker referral bounty:** PKR 500–1,000 paid **only after the
  referred worker is verified AND completes their first paid booking** — not
  on signup (prevents fake-signup farming; ties the payout to real supply
  that actually earns). Budget this as a supply-CAC line in
  `pricing-and-unit-economics.md`.
- **Keep the worker take-rate high.** GharPar retains supply with a 70/30
  split (worker keeps 70%). Match or beat it: **worker keeps ~82–85% on
  hourly bookings** (17.5% platform commission) and the placement-fee model
  charges the *client*, not the worker — so the worker's take-home is
  visibly better than agency work. This is a recruiting message, not just a
  pricing choice: "keep more of what you earn, get verified once, get found."
- **Fast payout.** Cash-heavy economy; workers distrust delayed pay. MVP is
  cash-on-service (worker collects directly, we invoice commission), which
  means the worker is paid *immediately by the client* — lead with this in
  recruiting ("you get paid the same day, in cash, by the family").

### 2d. supply quality gate (do not skip under growth pressure)

Every worker goes through the vetting pipeline (feasibility §3, schema
`verifications`): CNIC check, credential check (PNC/council for healthcare),
HR video interview, references. **Risk #2 (a single serious incident by a
"verified" worker is fatal to the brand) means the vetting bar cannot be
lowered to hit a supply number.** Better to launch with 60 genuinely-vetted
workers than 200 rushed ones. Track *verified* supply, never *signed-up*
supply.

---

## 3. demand-side acquisition (turn on only after supply is live)

Sequencing rule: **do not spend on demand until each launch-cluster
subcategory has bookable inventory.** An acquired client who finds an empty
directory is a permanently-lost, trust-damaged client in a word-of-mouth
market.

### 3a. channels, cheapest-trust-first

1. **Warm/community demand before paid demand.** Founder- and team-network
   introductions inside the launch neighborhoods; the elder-care and
   new-parent use cases spread through family and mothers' groups. Seed the
   first 20–30 bookings from warm contacts so the review wall
   (`worker_public_profiles.rating_count`) is non-zero before strangers
   arrive — nobody books a 0-review worker.
2. **Neighborhood-level referral loop (client-side).** Give-and-get credit:
   a referring client gets a discount/credit, the new client gets a
   first-booking discount. Density (§1) makes this loop tight and cheap.
3. **The interview-before-hire hook as the lead marketing message.** No
   Pakistani competitor offers it (market-research §positioning). Every ad,
   landing page (MKT-1), and WhatsApp forward leads with "video-interview
   any caregiver before they ever enter your home." It is the differentiator
   *and* the anxiety-reducer that converts first-time buyers.
4. **Targeted digital** (Meta/Instagram, Google Search for "home nurse
   Lahore", "maid service DHA") — geofenced to the launch cluster only. Bid
   on the exact competitor-category terms buyers already search.
5. **Content/SEO trust storefront** (MKT-3 trust & safety, how-it-works,
   pricing) built on Webflow — indexed, honest, and doing the "what does
   verified mean" education that shortens the long healthcare sales cycle
   (feasibility §1 warns of long cycles).
6. **WhatsApp as a first-class channel.** Culturally the default contact
   method in Pakistan (Design MKT-4 already puts a WhatsApp chip on Contact).
   Expect and staff for inbound WhatsApp inquiries during the pilot even
   though automated WhatsApp notifications are phase-2 (see cross-role note).

### 3b. which demand segment first

Lead with **elder-care / post-hospital-discharge nursing and attendants** as
the beachhead: highest willingness-to-pay, clearest pain, already-validated
by ConsidraCare's pricing, and the segment where "interview + verified
credentials" matters most emotionally. Domestic staffing rides alongside as
the cross-sell (one client account, two families — market-research §moat)
and as the higher-volume, faster-converting demand that keeps the directory
active between higher-value healthcare bookings.

---

## 4. cold-start sequencing (the 90-day pilot)

| phase | days | focus | supply target | demand target | gate to advance |
|---|---|---|---|---|---|
| **P0 — pre-launch supply build** | −30 to 0 | Recruit + vet workers; no public demand spend. Build review wall via warm bookings. | 60–100 **verified** workers, every launch subcategory ≥3 | 20–30 seeded warm bookings, ratings collected | Directory has bookable inventory in all launch subcategories; ≥20 completed, rated bookings |
| **P1 — warm demand + referral loop** | 0 to 30 | Turn on client-side referral; founder-network demand; interview-hook messaging. Light paid test. | Sustain ≥80 active verified; replace churn | 100+ completed bookings; ≥10 permanent-placement requests | ≥60% of bookings from clients who found ≥3 relevant profiles; interview→book conversion measured |
| **P2 — paid demand scale-in** | 30 to 60 | Scale geofenced digital + SEO; measure CAC vs. LTV against `pricing-and-unit-economics.md`. | Grow supply to meet demand utilization (avoid stockouts) | 300+ cumulative bookings; ≥25 placements | Contribution margin positive on temp bookings; placement funnel converting |
| **P3 — prove repeatability** | 60 to 90 | Stabilize ops (no-show SOP, disputes, replacement guarantee); decide on city #2. | Utilization ≥ target; churn understood | Retention/repeat-booking rate emerging; commission collection working | Pilot pass criteria (§6) met → greenlight Karachi OR iterate |

**The ordering is load-bearing:** supply (P0) → warm demand + reviews (P1) →
paid demand (P2) → repeatability (P3). Skipping straight to paid demand
before P0's inventory and review wall exist is the classic marketplace
cold-start failure and directly triggers feasibility risk #1.

---

## 5. operational readiness the pilot depends on

Demand and supply plans fail without the ops SOPs feasibility §3 calls out.
Have these written and staffed *before* P1:

- **No-show / replacement SOP** — the trust promise. When a worker no-shows,
  ops must offer a replacement within hours (density in §1 makes this
  feasible). The replacement guarantee is also the primary
  anti-disintermediation lever (risk #3) and a placement-fee justification.
- **Incident-response SOP** — feasibility risk #2. Who is called, how a
  worker is suspended (`worker_profiles.status → suspended`, RLS removes them
  from the directory instantly), how the client is supported.
- **Dispute handling** — client raises a dispute on a booking (Design APP-18
  `Dispute` → APP-27 `Intervene`); ops resolves and records the outcome.
  (See cross-role note — the resolution record needs a clear home.)
- **Commission collection** — cash economy means the platform invoices
  workers for commission and suspends non-payers (feasibility §5). This is an
  ops process at MVP, not software; assign an owner.

---

## 6. success metrics (90-day pilot pass/fail)

Track weekly. The pilot "passes" (greenlights city #2) if, by day 90:

**Supply health**
- ≥ 80 active verified workers, with ≥3 bookable per launch subcategory.
- Worker churn < 20% monthly; worker utilization (booked shifts ÷ available
  worker-days) trending toward a level that makes worker take-home
  competitive with agency work (recruiting-message integrity).
- Verification throughput: median application→decision ≤ 5 business days
  (Design APP-8 promises "3–5 business days" — ops must hit it).

**Demand health**
- ≥ 300 cumulative completed bookings + ≥ 25 permanent placements.
- Directory-match rate ≥ 70% (share of searches that surface ≥3 relevant
  profiles) — the leading indicator that supply is keeping up with demand.
- First-booking→repeat rate emerging positive (word-of-mouth market =
  retention is the growth engine).

**Differentiator validation**
- Interview-before-hire actually used: ≥ 30% of first-time bookers/placement
  clients run a video interview first, and interview→hire conversion is
  measurably higher than no-interview. If nobody uses the interview, the core
  thesis is wrong and must be revisited.

**Trust integrity**
- Zero severe safety incidents. Serious-incident rate is a fatal metric, not
  a KPI to optimize — one bad event can end the pilot regardless of other
  numbers (risk #2).
- Rating quality: platform-wide average and the share of workers with ≥1
  review both healthy (a directory of un-reviewed workers doesn't convert).

**Economics**
- Positive contribution margin on temporary bookings, and blended CAC
  (supply + demand) recoverable within the LTV window modeled in
  `pricing-and-unit-economics.md`. Break-even is *not* a P0–P3 pilot
  requirement (the pilot buys learning), but the *trajectory* toward the
  break-even volumes in that document must be visible.

**Fail response (feasibility tone — adjust, don't shame):** if demand
outruns supply → pause demand spend, redouble §2 recruiting. If supply sits
idle → the demand segment or cluster is wrong; narrow further before
widening. If the interview hook is unused → re-interview buyers about what
trust signal they actually want. A pilot that misses its numbers but produces
a clear "why" and a cheaper next step is a successful pilot.
