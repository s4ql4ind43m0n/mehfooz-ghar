# mehfooz ghar — pricing & unit economics

Owner: Analyst Agent. Grounds the revenue model in the competitor rates in
`market-research.md` and the revenue-model recommendation in
`feasibility-analysis.md` §5. Companion: `go-to-market.md` (the volumes these
numbers must reach), `roadmap.md` (payment-gateway timing).

**Currency:** all figures PKR unless noted. USD conversions use
**~PKR 280/USD** (mid-2026, **[verify at planning time]** — the rupee has
been volatile). Rates are planning estimates from press-reported competitor
pricing; **re-verify before committing to a business plan.**

**Two revenue lines, priced off two different competitor anchors:**
1. **Temporary/hourly bookings** → percentage **commission** (anchor:
   ConsidraCare shift rates, Mauqa hourly rate).
2. **Permanent placements** → one-time **placement fee** (anchor: traditional
   staffing-agency norm of half-to-one month's salary).

Both models already have schema homes: `commission_rates` (versioned
percentages per service family + rate type), `commission_ledger`
(insert-only accounting), and `payments` (scoped to either an appointment or
a permanent request — see `system-design/database-schema.md` §9).

---

## 1. the anchors (from market-research.md, restated)

| service | competitor / source | market rate |
|---|---|---|
| Nursing care (12-hr shift) | ConsidraCare | PKR 6,000 / shift |
| Medical attendant (12-hr shift) | ConsidraCare | PKR 4,000 / shift |
| Health companion (12-hr shift) | ConsidraCare | PKR 3,000 / shift |
| 24-hr health companion | ConsidraCare | PKR 6,000 / day |
| Domestic help (hourly) | Mauqa Online | ~PKR 300 / hour |
| Beauty-at-home split precedent | GharPar | worker keeps ~70% (30% platform) |
| Permanent placement fee | traditional agencies (PDSP etc.) | ≈ 0.5–1× first month's salary |

Assumed permanent monthly salaries (Lahore, planning estimates
**[verify]**): house-maid/housekeeper 25,000–40,000; cook/governess/office
assistant 40,000–60,000; caregiver/attendant 45,000–70,000; home nurse
70,000–110,000.

---

## 2. take-rate decisions

> **CONFIRMED LAUNCH RATES (2026-07-19).** These are the real launch numbers,
> not placeholders — the seed's `commission_rates` must match them:
>
> | service_family | rate_type | percentage |
> |---|---|---|
> | healthcare | hourly_booking | **17.50** |
> | domestic_office | hourly_booking | **17.50** |
> | healthcare | placement_fee | **50.00** |
> | domestic_office | placement_fee | **50.00** |
>
> Both families launch at the **same** rate (17.5% hourly / 50% placement); the
> earlier "trim domestic to 15%" idea in §2a/§2c is a *post-pilot* lever held in
> reserve (the schema makes it a data change, not a code change), **not** a
> launch divergence. Filed to System-Design to replace the 15%/25% placeholders
> in `seed-data.md` §4.

### 2a. temporary/hourly commission — **17.5%** (feasibility range 15–20%)

- Sits well below GharPar's 30% platform take, which is deliberate: our
  recruiting message (`go-to-market.md` §2c) is "keep more of what you earn."
  Worker keeps **82.5%**; GharPar's worker keeps 70%. That gap is a
  supply-acquisition weapon in the pilot.
- Charged as a commission the platform **invoices to the worker** at MVP
  (cash-on-service: client pays worker directly), reconciled through
  `commission_ledger`. Phase-2 gateway (P2-3) flips this to an automatic
  split at checkout — same ledger, no schema change (schema §9 rationale).
- Configurable per service family via `commission_rates` — healthcare and
  domestic can diverge later (e.g. hold healthcare at 17.5%, trim domestic to
  15% to win the price-sensitive Mauqa segment) without a code change.

### 2b. permanent placement fee — **50% of first month's salary**

- Midpoint-low of the agency norm (0.5–1×), chosen to undercut opaque
  incumbents while the replacement guarantee justifies the fee.
- Charged to the **client**, prepaid where possible (this is the
  anti-disintermediation lever — risk #3: charge upfront so off-platform
  leakage is already priced in).
- **Includes a replacement guarantee** (e.g. one free re-match if the placed
  worker leaves/underperforms within 30 days) — the guarantee is the fee's
  justification and the moat vs. phone-first agencies.

---

## 3. worked unit economics — per temporary booking

Variable cost assumptions (MVP, cash model):
- Payment processing: **~0** at MVP (cash/transfer, no gateway). Phase-2
  gateway adds ~2% MDR on the *gross* — modeled in §3b.
- SMS/notifications: ~4 transactional SMS × ~PKR 1.5 = **~PKR 6/booking**
  **[verify local SMS gateway rate]**.
- Video interview (Daily.co): effectively **~0** at pilot volume (free tier,
  tech-stack ADR-07); not every booking has an interview.
- Support/ops allocation: a blended **~PKR 40/booking** at pilot scale
  (people cost spread over volume; falls as volume rises).

### 3a. MVP (cash) contribution per booking

| booking type | client pays | commission @17.5% | variable cost | **contribution** |
|---|---|---|---|---|
| Nursing shift (12h) | 6,000 | 1,050 | ~46 | **~1,004** |
| Medical attendant | 4,000 | 700 | ~46 | **~654** |
| Health companion | 3,000 | 525 | ~46 | **~479** |
| Domestic (4-hr visit @300/hr) | 1,200 | 210 | ~46 | **~164** |
| Domestic (full day @300×8) | 2,400 | 420 | ~46 | **~374** |

Healthcare bookings throw off **3–6× the contribution** of domestic hourly
bookings — which is why `go-to-market.md` leads demand with elder-care/nursing
even though domestic converts faster and higher-volume. Blended contribution
depends on mix; §5 stresses it.

### 3b. phase-2 (gateway) — the ~2% MDR drag

At gateway checkout the platform touches the gross, so MDR applies to the
full amount, not just commission:

- Nursing shift: MDR ≈ 2% × 6,000 = **120**; contribution ≈ 1,050 − 120 − 46
  ≈ **~884** (a ~12% haircut on commission). Acceptable for the automation,
  prepaid-guarantee, and leakage-prevention benefits — but it is the reason
  MVP stays cash and the gateway is deferred (feasibility §5, roadmap P2-3).

---

## 4. worked unit economics — per permanent placement

| role | assumed 1st-month salary | placement fee @50% | est. variable cost* | **contribution** |
|---|---|---|---|---|
| House-maid / housekeeper | 30,000 | 15,000 | ~2,500 | **~12,500** |
| Cook / office assistant | 50,000 | 25,000 | ~3,000 | **~22,000** |
| Caregiver / attendant | 60,000 | 30,000 | ~3,500 | **~26,500** |
| Home nurse | 90,000 | 45,000 | ~4,000 | **~41,000** |

\* Variable cost per placement is dominated by **human matching + interview
coordination + replacement-guarantee provisioning**, not software. Modeled as
~PKR 2,500–4,000 of ops time plus a reserve for the ~15–20% of placements
expected to trigger a free re-match within the guarantee window. Re-verify
the replacement rate from pilot data — it is the single biggest swing factor
in placement contribution.

**Placements are the profit engine.** One nurse placement ≈ the contribution
of ~40 nursing shift bookings. The pilot's placement funnel (permanent-staff
requests → candidates → interview → placement) therefore matters more to
break-even than raw booking count.

---

## 5. break-even & sensitivity

### 5a. monthly fixed cost (pilot burn) — planning estimate

| line | monthly PKR | note |
|---|---|---|
| Software/infra | ~42,000 | ~$150 (feasibility §5: Supabase, Vercel, Webflow, Daily, SMS, monitoring) |
| Vetting/ops staff (2) | ~160,000 | the dominant cost — human-in-the-loop verification |
| Ops/placement lead (1) | ~150,000 | matching, disputes, commission collection |
| Pilot marketing | ~150,000 | geofenced demand + referral bounties |
| Misc (legal, tools, buffer) | ~100,000 | |
| **Total pilot burn** | **~600,000/mo** | ~$2,150/mo — **people and marketing dwarf software** |

Founder salary assumed unpaid during pilot; add it for a fully-loaded view.

### 5b. break-even volume (must cover ~600,000/mo contribution)

Three illustrative mixes that each clear break-even:

| scenario | placements/mo | temp bookings/mo | placement contrib | temp contrib | **total contrib** |
|---|---|---|---|---|---|
| **Placement-led** | 30 (mixed avg ~20,000) | 200 (avg ~500) | 600,000 | 100,000 | **700,000** ✅ |
| **Balanced** | 20 (avg ~22,000) | 500 (avg ~500) | 440,000 | 250,000 | **690,000** ✅ |
| **Booking-led** | 8 (avg ~20,000) | 1,000 (avg ~500) | 160,000 | 500,000 | **660,000** ✅ |

Every path to break-even needs **either ~20–30 placements/mo or ~1,000
bookings/mo** (or a blend). The placement-led path is the most capital-
efficient and the least supply-intensive — reinforcing why the placement
funnel is a pilot priority, not a phase-2 afterthought.

### 5c. sensitivity levers (which knob moves break-even most)

| lever | change | effect on break-even |
|---|---|---|
| **Commission take-rate** | 17.5% → 20% | Temp contribution +14%; but risks the "keep more" recruiting message — supply cost may rise more than the revenue gained. **Weak lever; guard it.** |
| **Placement fee** | 50% → 75% of salary | Placement contribution +~50%; strong revenue lever, but widens the gap vs. undercutting incumbents and may slow placement conversion. **Strong but demand-elastic.** |
| **Mix shift toward healthcare/placements** | more nursing + placements | Largest positive swing — a nurse placement ≈ 40 domestic bookings. **The dominant lever; drives GTM segment choice.** |
| **Replacement-guarantee rate** | 15% → 30% of placements | Directly erodes placement contribution; a bad-vetting signal. **Watch closely; it links economics to trust (risk #2).** |
| **Gateway MDR (phase-2)** | +2% on gross | ~12% haircut on temp commission; negligible on placements. **Reason MVP stays cash.** |
| **Fixed burn (team size)** | +1 vetting staff | +~160,000/mo break-even; verification throughput vs. cost is the core ops trade. |
| **Disintermediation leakage** | 10–30% of matches transact off-platform | Silently raises effective CAC; mitigated by prepaid placement fees + replacement guarantee (risk #3). **Prices itself into the placement model — another reason to favor placements.** |

### 5d. commission-collection reality (cash economy)

Modeled contribution assumes commission is actually collected. In a cash
market, invoiced commission has **leakage risk** — workers who collect cash
from clients may under-report or delay. Mitigations already in the plan:
placement fees are prepaid by the client (no worker-collection step),
non-paying workers are suspended (`worker_profiles.status`), and phase-2's
gateway auto-split (P2-3) removes the collection step entirely for prepaid
bookings. **Assume 10–15% temp-commission leakage in early pilot months** and
treat gateway migration as the structural fix, not better invoicing.

---

## 6. summary

- **Prices:** 17.5% commission on temporary bookings (worker keeps 82.5% —
  beats GharPar's 70% to win supply); 50%-of-first-month placement fee on
  permanent hires (undercuts opaque agencies, justified by a 30-day
  replacement guarantee).
- **Per-unit:** a nursing shift nets ~PKR 1,000 contribution; a nurse
  placement nets ~PKR 41,000 — placements are ~40× a booking and are the
  profit engine.
- **Break-even:** ~PKR 600k/mo burn (people + marketing dominate, software is
  <10%); cleared by ~20–30 placements/mo, ~1,000 bookings/mo, or a blend. The
  placement-led mix is the most efficient path.
- **Biggest lever:** service-mix toward healthcare and placements — it dwarfs
  take-rate tuning. **Biggest risk to the model:** commission leakage in the
  cash economy and the replacement-guarantee rate; both are structurally
  fixed by disciplined vetting and the phase-2 gateway, not by squeezing
  the take-rate.
- All numbers are planning estimates off press-reported competitor rates —
  **re-verify rates, salaries, SMS/MDR costs, and the PKR/USD rate before
  business planning.**
