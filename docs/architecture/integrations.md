# integrations — mehfooz ghar

Every third-party service: what it does, how we authenticate, how it
fails, what it costs. All secrets live in Supabase Edge Function secrets
(or Vercel env for the rare public keys); nothing in the repo.
**[verify]** marks facts to re-check at build time.

---

## 1. daily.co — embedded video interviews (mvp)

**Role.** Powers UC-10/FR-9: in-app video interviews between client and
worker (plus optional admin/HR), and HR applicant interviews, via **Daily
Prebuilt** embedded in the app's interview page.

**Integration design.**
- **Room lifecycle**: `create-interview-room` (webhook on interview
  `scheduled`) calls Daily REST `POST /rooms` → private room,
  `exp` = slot end + 30 min grace, `max_participants: 3`, prejoin lobby
  on. Room name/url stored on the interview record. Rooms self-expire —
  no cleanup job.
- **Access**: rooms are `private`; joining requires a **meeting token**
  minted by `issue-meeting-token`, which first asserts (against Postgres)
  that the caller's JWT belongs to the interview's client, worker, or an
  admin. Tokens carry identity (display name, role) and expiry. The room
  URL alone is useless — this is the "join gated to the two participants
  + admin" requirement (FR-9).
- **Recording**: cloud recording is **off by default**. UI shows a
  "request recording" control; recording can start only after *both*
  parties tap consent, each consent stored in `consents` (user, interview,
  timestamp, policy version). Daily Prebuilt displays the recording
  indicator natively. PECA-aware per feasibility §4.
- **Auth model**: single Daily API key, held only in Edge Function
  secrets. Browser gets only short-lived meeting tokens.

**Failure modes.**
- Daily API down at scheduling → function retries (webhook redelivery);
  if still failing, interview shows "room pending"; admin can paste an
  external meeting URL into the same `meeting_url` field → page renders a
  plain join link (documented fallback, ADR-07).
- Participant network too weak for WebRTC → Prebuilt degrades
  (audio-only); worst case, fall back to a phone call and mark the
  interview completed manually.
- Vendor exit risk → integration is isolated in two Edge Functions +
  one embed component; Whereby/JaaS are drop-in-shaped alternatives.

**Cost (verified July 2026).** Free: 10,000 participant-minutes/month;
then $0.004/participant-minute; cloud recording $0.0135/min. MVP
(~150 interviews × ~2.2 participants × 30 min ≈ 9.9k pm) ≈ **$0/mo**;
10x ≈ **$350–400/mo** before volume discounts — trigger to renegotiate or
evaluate 8x8 JaaS (ADR-07).
Sources: [Daily pricing](https://www.daily.co/pricing/video-sdk/),
[Daily pricing blog](https://www.daily.co/blog/announcing-our-new-pricing/).

## 2. resend — transactional email (mvp)

**Role.** FR-11 email notifications (application receipts, approval
invites, booking lifecycle, interview reminders) and Supabase Auth email
(OTP/reset) via Resend's SMTP relay configured in Supabase Auth settings.

**Integration.** API key in Edge Function secrets; sending domain
`mail.mehfoozghar.pk` with SPF/DKIM/DMARC. All product email goes through
the `notify` function (single choke point for templates, logging,
suppression).

**Failure modes.** Resend outage → notifications rows still insert
(in-app bell keeps working); `notify` retries via webhook redelivery;
email is never load-bearing for state (links open app pages that re-read
the DB). Deliverability to PK consumer inboxes (Gmail-dominated) is
fine with proper DKIM.

**Cost.** Free tier 3,000 emails/mo (100/day) **[verify current limits]**
→ $20/mo tier at 10x. Rejected: SES (cheapest at scale but slower setup,
console-heavy for a tiny team; revisit at high volume), Mailgun (pricier
entry, no advantage).

## 3. sms — local pakistani gateway (mvp)

**Role.** FR-11: OTP for phone signup (via Supabase "Send SMS" auth hook
→ `send-auth-sms`) and booking-critical alerts (request received,
accepted/rejected, reminder) for users who ignore email — most Pakistani
workers.

**Decision.** Use a **local branded-SMS provider with a plain HTTP API**.
Candidates to price at build time **[verify]**: Eocean, Veevotech,
Sendpk/H3, Telenor/Jazz business SMS direct. Selection criteria: branded
sender ID ("MehfoozGhar"), delivery reports, all-network coverage
(Jazz/Telenor/Zong/Ufone), API + IP allowlisting, prepaid bundles.
Typical PK branded-SMS rates ≈ PKR 0.5–2.5/message **[verify]**.

**Why not Twilio (rejected).** Sending to Pakistan runs roughly
$0.20–0.40/SMS **[verify]** — 20–100x local rates — and international
routes to PK suffer sender-ID rewriting and filtering; PTA-registered
local routes deliver more reliably. Twilio remains the break-glass
fallback if a local provider misbehaves (the `send-auth-sms` function
isolates the swap).

**Failure modes.** Gateway down → OTP falls back to email OTP (offer both
at signup); alerts fall back to email + in-app. Delivery reports logged;
undelivered booking-critical SMS retried once on the alternate channel.

**Cost.** Usage-based; MVP ≈ $10–30/mo, 10x ≈ $100–300/mo.

## 4. cloudflare turnstile — form abuse protection (mvp)

**Role.** Protects the unauthenticated worker-application form (and
contact forms) from junk/spam floods that would poison the vetting queue.
Widget on the form; token verified server-side in
`submit-worker-application`. Free; invisible-mode keeps low-digital-
literacy applicants unblocked. Rejected: reCAPTCHA (worse UX, Google
dependency, occasional reachability complaints in PK).

## 5. webflow cms api — optional featured-workers sync (mvp, cuttable)

**Role.** Nightly `sync-featured-workers` cron pushes 6–12 curated
published profiles (name, photo, category, rating, deep link) into a
Webflow CMS collection for the landing page (ADR-03 exception).

**Integration.** Webflow site API token (scoped to CMS) in function
secrets; rate limit 60 req/min — trivial at this volume. Sync is
one-way, idempotent (upsert by worker ID), and non-critical: on failure
the landing page simply shows the previous batch. Cut this feature freely
if timeline slips.

## 6. maps / geolocation (mvp: minimal)

- MVP needs only: (a) browser Geolocation API for GPS-stamped shift
  check-in/out (FR-13) — no vendor, no key; coordinates stored on
  `shift_events`; (b) a **static map image** of the booking address on
  the appointment page — Google Maps Static API or OSM-based static tiles
  **[verify quota/keys at build; Google Static Maps has a free monthly
  credit]**.
- Address entry is text + area dropdown (Lahore areas seeded); no
  autocomplete dependency in MVP (Places API is a cost/complexity add
  that filters + free text cover at launch).

## 7. phase-2 stubs (accommodated, not built)

### 7.1 nadra verisys api

- **Plug point**: `verify-cnic` Edge Function (reserved) writing
  `verifications` rows with `method='verisys_api'`; the APP-25 recorder's
  method picker gains a third identity option, and its admin UI button flips
  from "record manual check" (today: `manual_everisys` / `sms_8009`) to "run
  check" (`verisys_api`). Schema unchanged (ADR-08) — the automated path is
  just another value on the same `verification_method` enum.
- **Auth model**: institutional credentials issued after Nishan-portal
  onboarding (company registration, agreement, per-check fees; expect
  weeks–months lead time — start paperwork during MVP build).
  Likely IP-allowlisted API with issued credentials **[verify exact
  auth mechanism and per-verification fee at onboarding]**.
- **Failure modes**: API rejects/timeouts fall back to the manual
  process, which never goes away; every attempt is a `verifications` row
  regardless of outcome (audit).
- e-Sahulat biometric verification for healthcare workers rides the same
  table (`method='esahulat_biometric'`, kiosk receipt as reference).

### 7.2 payment gateway — safepay or payfast (aggregator first)

- **Plug point**: `payments.gateway/gateway_ref/gateway_status` columns
  (nullable, exist from day one) + reserved `payment-webhook` Edge
  Function. Prepaid checkout redirects to the aggregator's hosted page;
  webhook (HMAC-verified) confirms; `commission-calc` runs unchanged.
- **Choice rationale for later**: an aggregator (Safepay or PayFast
  Pakistan) bundles JazzCash + Easypaisa + cards + bank behind one API
  (~2% MDR ballpark **[verify]**), versus two direct wallet
  integrations. Decide on live pricing then; nothing in MVP depends on
  the choice.
- **Failure modes to design for then**: webhook replay/idempotency keys,
  pending-timeout reconciliation, refund path.

### 7.3 maps live tracking (with p2-2)

Worker mobile app posts `location_pings` (PostgREST, RLS: own shift
only); client map via Google Maps JS SDK. Cost gate: Maps SDK free-tier
credit, then usage pricing **[verify at build]**.

### 7.4 whatsapp business api (notification channel)

Not in the brief's stub list but noted deliberately: WhatsApp is
Pakistan's dominant channel and will outperform SMS for lifecycle
notifications. The `notify` function's channel abstraction (in-app /
email / sms) should treat channels as pluggable so WhatsApp (via BSP,
e.g., Twilio/360dialog) is additive in phase 2. Zero MVP work beyond not
hard-coding the channel enum.

---

## summary table

| service | phase | auth | monthly cost mvp → 10x |
|---|---|---|---|
| Daily.co | MVP | API key (edge secrets) + meeting tokens | $0 → ~$400 |
| Resend | MVP | API key + SMTP relay | $0 → $20 |
| Local SMS gateway | MVP | API key / IP allowlist | ~$10–30 → $100–300 **[verify]** |
| Cloudflare Turnstile | MVP | site + secret key | $0 |
| Webflow CMS API | MVP (optional) | scoped site token | $0 (in site plan) |
| Static map image | MVP | API key | ~$0 (free credit) **[verify]** |
| NADRA Verisys | phase 2 | institutional creds (Nishan) | per-check fee **[verify]** |
| Safepay / PayFast | phase 2 | merchant creds + HMAC webhooks | ~2% MDR **[verify]** |
| Google Maps SDK | phase 2 | API key | usage **[verify]** |
| WhatsApp BSP | phase 2 | BSP account | usage |
