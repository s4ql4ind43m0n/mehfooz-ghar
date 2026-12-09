# Mehfooz Ghar — screen specs

Companion to `design-system.md` (tokens/components referenced by name
below) and `user-flows.md` (navigation shown as diagrams). Screens are
grouped by surface per the July 2026 planning brief (not included) Each entry: purpose, layout (mobile-first, desktop deltas),
components used, states, copy notes (incl. Urdu pairs where the brief
requires them), and primary actions with their destination/trigger.

Surface legend: **MKT** = Webflow marketing site (`mehfoozghar.pk`),
**APP** = Next.js app (`app.mehfoozghar.pk`). 4 marketing screen groups
(covering 6 pages) + 25 app screens (APP-5…APP-29) = 29 numbered entries
below, plus 4 shared patterns at the end — within the brief's ~20-25 "screen" scope
once the grouped marketing pages and shared patterns are counted as
single units rather than one-per-page.

---

## MKT-1. Home / landing

**Purpose.** Convert a cold visitor into either a client (browse/book) or
a worker applicant, by making the trust pipeline legible in one scroll.
This is the hero differentiator screen per market research — lead with
Verified → Interviewed → Rated, nobody else in the Pakistani market has
all three.

**Layout — mobile.** Sticky top bar (logo + hamburger). Hero: headline
("Hire home care and home staff you can actually trust"), subhead, two
CTAs stacked (`Find a Muhafiz` primary → deep-links to APP browse
categories; `Apply as a Muhafiz` outline → APP application form), hero
illustration (flat-style home scene, not stock photo). Below: **trust
pipeline strip** — 3 steps horizontally scrollable on mobile
(Verified badge icon / Interviewed icon / Star icon), each with one
sentence. Service-family cards (Healthcare, Home & Office Staff) —
tappable, link to MKT categories anchor / APP browse categories.
Featured Muhafiz carousel (synced nightly per ADR-03 optional sync;
3 curated profile cards). Testimonial/rating strip. Footer: about, trust
& safety, pricing, contact, social, Urdu language note ("اردو میں مدد
دستیاب ہے" — "Help available in Urdu").

**Layout — desktop.** Hero becomes two-column (copy+CTA left, illustration
right). Trust pipeline strip becomes 3 fixed columns. Service-family cards
side-by-side. Nav bar shows full horizontal menu (How it works, Trust &
Safety, Pricing, About, Contact) + `Log in` + primary `Find a Muhafiz`.

**Components.** Top nav (MKT variant — no bell/avatar, just Log in link),
primary/outline buttons, service-family cards, worker profile card
(compact, no CTA button — links straight to profile), star rating,
verified badge, footer.

**States.** Loading (featured-worker carousel skeleton), empty (if
featured sync hasn't run yet, fall back to a static "why Mehfooz Ghar"
3-card block instead of an empty carousel — never show an empty
carousel).

**Primary actions.** `Find a Muhafiz` → APP browse categories.
`Apply as a Muhafiz` → APP apply-as-muhafiz step 1. `Log in` → APP login.
Featured profile card tap → APP worker profile detail.

---

## MKT-2. How it works (client) / How it works (worker)

**Purpose.** One template, two content variants (toggle tabs at top:
"For families" / "For Muhafiz"), explaining the flow end-to-end to
reduce first-booking and first-application anxiety.

**Layout.** Tab switcher (pill toggle) under a shared header. Vertical
numbered step list (icon + title + 1-2 sentence body) — Client variant:
1 Browse & compare verified profiles, 2 Video-interview before you
commit, 3 Book an hourly visit or request permanent placement, 4 Track
the shift and rate afterward. Worker variant: 1 Apply with your CNIC and
credentials, 2 Our HR team verifies and interviews you, 3 Your profile
goes live, 4 Accept requests and get paid. Each step numbered with a
filled circle (`--color-primary-700`), connecting vertical line. CTA at
bottom matching the active tab (`Find a Muhafiz` / `Apply as a Muhafiz`).

**Components.** Tab toggle, numbered step list, icon set (Guardian
Line icons per design-system §5).

**States.** Static content page — no loading/empty/error states beyond
standard MKT page load.

**Primary actions.** Tab switch (client-side, no navigation). Bottom CTA
→ APP browse categories or APP apply-as-muhafiz.

---

## MKT-3. Trust & safety

**Purpose.** Explicitly explain the verification checklist (answers the
"what does Verified mean?" tooltip from anywhere in the app) and frames
safety mechanisms honestly — including naming what's **not** built yet
(live surveillance) as a labeled "coming soon, opt-in" item so the brief's
constraint against overclaiming phase-2 features is respected in copy.

**Layout.** Header + intro paragraph. Verification checklist card: CNIC
check (NADRA e-Verisys), credential/certificate check (incl. PNC
registration for medical roles), HR video interview, reference check —
each as a row with a shield-check icon. "What we don't do yet" honest
section: live camera surveillance during shifts is **opt-in, phase 2,
consent-required from everyone present** — shown as a muted card with a
"Coming soon" chip (`--color-neutral-state`), not a feature promise.
Shift safety section: check-in/check-out with timestamp, ratings/reviews,
report-a-concern contact path. Data privacy summary (short, links to full
policy).

**Components.** Checklist rows, "coming soon" chip, static content
sections.

**States.** Static.

**Primary actions.** None beyond nav; a `Report a concern` mailto/contact
link is the only interactive element.

---

## MKT-4. Pricing / fees, About, Contact

**Purpose.** Round out the low-code trust storefront. Specced together —
same template family, per brief allowance.

**Pricing/fees layout.** Two pricing cards side by side (stack on
mobile): "Hourly & temporary bookings" (platform commission disclosed
transparently, e.g. "We add a small service fee shown before you
confirm — no hidden charges") and "Permanent placement" (placement fee
model, replacement-guarantee note). No live calculator in MVP (pricing
varies per worker rate) — copy directs to "see live rates on any worker's
profile."

**About layout.** Founder/mission narrative, "why we started in Lahore"
paragraph, team section optional.

**Contact layout.** Simple form (name, email, message) posting to a
Webflow-native form handler (no Supabase involvement — marketing site
stays stateless per ADR-04) + WhatsApp/phone contact chip (culturally
expected contact channel in Pakistan).

**Components.** Pricing card, static content blocks, simple form
(Webflow native — not a design-system form component since it never
touches the app backend).

**States.** Contact form: default / submitting / success ("Thanks, we'll
reply within one business day") / error inline.

**Primary actions.** Pricing card CTAs → APP browse categories (hourly)
or APP request-permanent-staff form (permanent — gated behind login,
so CTA routes through login if unauthenticated). Contact form submit.

---

## APP-5. Login (all roles)

**Purpose.** Single login surface for client, worker, admin/HR, owner;
role-based redirect after auth per `system-architecture.md` §3.

**Layout — mobile & desktop (same, centered card, no split-screen).**
Logo, `--text-h2` "Welcome back", email/phone toggle field (single input
that accepts either, per FR-1), password field with show/hide toggle,
`Forgot password?` link, primary `Log in` button (full-width, lg size,
48px+), divider, `Don't have an account? Sign up` (client signup) +
separate smaller line `Applying as a Muhafiz? Apply here` (routes to
application form — reinforces that workers don't "sign up," they apply,
per UC-01/UC-03 distinction). Urdu pair under the headline for worker
discoverability: "خوش آمدید" small caption under "Welcome back."

**Components.** Auth card, input, password input w/ visibility toggle,
primary button, inline link.

**States.** Default / submitting (button shows spinner, disabled) /
error (inline banner above form: "Incorrect email/phone or password" —
generic message, never reveals which field is wrong, security best
practice) / account-pending-review error specific to a worker applicant
trying to log in before approval ("Your application is still under
review — we'll email you once it's approved" with a link to
worker-application-status).

**Primary actions.** `Log in` → role-based redirect (client dashboard /
worker dashboard / admin dashboard). `Forgot password?` → APP-7 forgot
password. `Sign up` → APP-6 client signup. `Apply here` → APP-8 apply
as Muhafiz.

---

## APP-6. Client signup

**Purpose.** UC-02 self-service registration.

**Layout.** Same centered-card pattern as login. Fields: full name,
email, phone, city (select — Lahore only enabled at launch, Karachi/
Islamabad shown disabled with "Coming soon" per single-city MVP scope),
password + confirm, consent checkbox ("I agree to the Terms and Privacy
Policy" — required, links open in new tab), primary `Create account`
button. Below: `Already have an account? Log in`.

**Components.** Input, select (with disabled options), checkbox, primary
button.

**States.** Default / field-level validation errors (inline, on blur) /
submitting / **OTP verification step** (same screen transitions to a
6-digit code input + "Resend code in 00:30" countdown, per FR-1) /
success → redirects straight into client dashboard (no separate
"welcome" interstitial — reduce friction per product principle of
"starting is easy," borrowed in spirit from the sibling productivity-app
brief's tone even though this is a different product).

**Primary actions.** `Create account` → OTP step → client dashboard.

---

## APP-7. Forgot password

**Purpose.** Standard reset flow, included because FR-1 requires
password auth and the brief's screen list implies it under login.

**Layout.** Centered card: email/phone input, `Send reset link` button.
Confirmation state replaces the form in place: "If an account exists for
that email/phone, we've sent a reset link" (deliberately non-revealing
of account existence).

**Components.** Input, primary button, inline confirmation panel.

**States.** Default / submitting / sent.

**Primary actions.** `Send reset link` → sent state. `Back to login` link.

---

## APP-8. Apply as a Muhafiz (worker application)

**Purpose.** UC-01 — the worker-supply intake form. No account exists
yet at any point in this flow (requirements §3 correction from the
original report). This is the screen with the highest concentration of
low-digital-literacy users, so it gets Urdu label pairs throughout per
the brief's explicit worker-facing-flow requirement, and every field
uses the 48px+ tap-target rule.

**Layout.** Stepper header, 4 steps ("قدم" / "Step" X of 4), each step
one focused screen (not a long single-page form — reduces overwhelm for
first-time digital-form users):

- **Step 1 — Personal data** / "ذاتی معلومات": full name / "پورا نام",
  CNIC number / "شناختی کارڈ نمبر" (formatted input, force-LTR per
  design-system §8 even though the page may render RTL), phone / "فون
  نمبر" (force-LTR), email (optional), city/area — Lahore areas only,
  gender.
- **Step 2 — CNIC + document uploads** / "دستاویزات اپلوڈ کریں":
  CNIC front photo, CNIC back photo, a live selfie (camera-capture
  button, not just file picker — improves fraud resistance and is
  easier for low-literacy users than navigating a file browser),
  certificates/credentials (multi-file upload, optional per category —
  labeled "Nursing/PNC certificate" etc. contextually once a category is
  chosen in step 3, so step order is deliberately personal→docs→category
  even though docs conceptually depend on category — the form asks for
  CNIC/selfie first because those are universal, then narrows). Each
  upload field shows the shield-lock "stored securely" trust microcopy
  per design-system §6.2.
- **Step 3 — Categories & rate** / "کیٹیگری اور نرخ": multi-select of
  subcategories (grouped under Healthcare / Home & Office Staff family
  headers), desired rate per category (PKR/hour or /shift, force-LTR
  number field), years of experience (select), availability (simple
  weekday checkboxes, refined later in APP-21 profile editor after
  approval — keep this step light).
- **Step 4 — Review & submit** / "جائزہ لیں اور جمع کروائیں": read-only
  summary of all entered data grouped by step (each group has an `Edit`
  ghost-link jumping back to that step), **two required consent
  checkboxes**: (1) "I consent to Mehfooz Ghar verifying my CNIC and
  contacting my references" / "میں اپنی شناخت کی تصدیق کے لیے رضامند ہوں",
  and (2) a **data-processing consent** — "I consent to Mehfooz Ghar
  storing and processing my documents and personal data for vetting" with
  a visible policy-version reference (captured into a `consents` row;
  architecture inbox 2026-07-19), `Submit application` primary button
  (lg, 48px+).

**Submitted state.** Full-screen confirmation (replaces the stepper):
shield-clock illustration, "Application received!" / "درخواست موصول
ہوگئی", "We'll review your documents and be in touch within 3-5 business
days" / Urdu pair, `Check my status anytime` link → APP-23 application
status (bookmarkable/emailed link), no `Continue to dashboard` button
(there is no dashboard yet — reinforces UC-01's no-account postcondition
honestly rather than implying one exists).

**Components.** Stepper (bilingual step labels), input w/ Urdu-paired
label, CNIC-formatted input (force-LTR), camera-capture selfie control,
file upload w/ trust microcopy, multi-select grouped by family, rate
input, checkbox, read-only review summary w/ per-section edit links,
confirmation panel.

**States.** Per-step validation (inline, bilingual error text e.g.
"CNIC must be 13 digits" / "شناختی کارڈ نمبر 13 ہندسوں کا ہونا چاہیے"),
upload-in-progress (per-file progress indicator), upload-failed (retry
per file, doesn't block other fields), submitting, submitted, error
(submission failure — form data preserved locally, retry banner).

**Primary actions.** `Next` per step, `Back`, per-step `Edit` links from
review, `Submit application` → creates `worker_application` row
(status=pending_review) + signed upload URLs per architecture §6.1 →
submitted state. `Check my status anytime` → APP-23.

---

## APP-9. Browse categories

**Purpose.** UC-04, top of the public browse funnel.

**Layout — mobile.** Page title "What kind of help do you need?", two
large tappable family cards stacked: **Healthcare** (icon: heart-pulse,
subtitle "Nurses, attendants, physiotherapists & more") and **Home &
Office Staff** (icon: home/briefcase pairing, subtitle "Housekeepers,
office assistants & more"). Below each family card, a horizontally
scrollable row of its top subcategory chips as a preview (tapping a chip
jumps straight to that filtered directory).

**Layout — desktop.** Two large cards side by side, subcategory chip
rows beneath each, wider hero illustration per card.

**Components.** Family card (large variant of worker-profile card
pattern, image + title + subtitle + chip row), category badge chips.

**States.** Static content, near-instant load (no network dependency
beyond category list, which is small/cacheable) — no loading skeleton
needed beyond a brief shimmer on first paint.

**Primary actions.** Family card tap → APP-10 browse subcategories
(filtered to that family). Subcategory chip tap → APP-11 worker directory
pre-filtered to that subcategory.

---

## APP-10. Browse subcategories

**Purpose.** UC-04/UC-05 — second funnel step, listing all subcategories
within a chosen family (e.g. under Healthcare: ICU nurse, Staff nurse,
Nursing attendant, Nursing aid, ICU technician, Physiotherapist, Speech
therapist, Midwife, Pediatric nurse, Caregiver, Babysitter/Nanny).

**Layout — mobile.** Breadcrumb ("Healthcare" with back chevron), grid of
subcategory cards (icon + name + "X verified Muhafiz available" count),
2 columns.

**Layout — desktop.** 4-column grid, breadcrumb + family description
strip at top.

**Components.** Subcategory card (icon, label, count badge), breadcrumb.

**States.** Loading (skeleton grid), empty (a subcategory with zero
approved workers still shows the card but with "Coming soon in Lahore" —
never hides it, since hiding categories undermines the "two full service
families" positioning) rather than an error.

**Primary actions.** Card tap → APP-11 worker directory filtered to that
subcategory. Breadcrumb → APP-9.

---

## APP-11. Worker search / directory results (with filters)

**Purpose.** UC-05/UC-06 — the core discovery screen; must load <2s on
3G per NFR (drives the "paginate + optimize images" layout notes below).

**Layout — mobile.** Sticky header: subcategory name + result count +
`Filter` button (opens bottom sheet) + `Sort` dropdown (Rating / Rate:
low-high / Rate: high-low / Experience). Below: vertically stacked
worker profile cards (per design-system §6.3), infinite-scroll-free —
**paginated** (20/page, "Load more" button) to keep the performance
budget predictable per NFR. Empty-filter-result state and error state
per §"shared patterns" below.

**Filter bottom sheet** (mobile) / **filter sidebar** (desktop, left
column, sticky): City/area (select, Lahore areas only), Gender
(radio: Any/Female/Male — relevant for household comfort/modesty
preferences, a real and legitimate filter in this market per UC-06),
Rate range (dual slider, PKR), Experience (select: Any/1+/3+/5+ years),
Minimum rating (star selector), Availability (select: Any/Available
today/This week). `Apply filters` primary button (mobile sheet) / filters
apply live on change (desktop). `Clear all` ghost link.

**Layout — desktop.** 3-column card grid + persistent left filter
sidebar (25% width), sort dropdown top-right of results.

**Components.** Worker profile card, filter sidebar/sheet, select,
dual-range slider, radio group, star selector, sort dropdown, pagination
"Load more" button, verified badge (on every card).

**States.** Loading (skeleton cards, 6 shown), empty results ("No
Muhafiz match these filters yet — try widening your search," with a
`Clear filters` CTA — illustration per design-system §5, not a bare
message), error (network failure — "Couldn't load results, retry" with
retry button), populated (default).

**Primary actions.** Card tap → APP-12 worker profile detail. Filter
apply → re-query, updates count + list. Sort change → re-query.

---

## APP-12. Worker public profile detail

**Purpose.** UC-05 detail view; the trust-conversion moment — must make
verification, interview availability, and ratings impossible to miss,
per the brief's instruction to keep the interview-before-hire flow
prominent here specifically.

**Layout — mobile.** Hero block: large photo, name, verified badge
(prominent, top-right of photo), subcategory + years experience,
rating stars + "(32 reviews)" (anchors to reviews section on scroll),
city/area, rate (`PKR 4,000/shift` or `/hr`). **Two CTAs side by side,
equal visual weight** (per brief: interview is not a secondary
afterthought): `Request interview` (secondary/accent button) and
`Book appointment` (primary button). Below hero: tabbed or stacked
sections — Bio, Verification details (expandable checklist: CNIC
verified date, credentials list with cert names, HR interview completed
date — each with a shield-check icon and short audit-style line, e.g.
"CNIC verified 12 Jun 2026"), Availability calendar preview (read-only
week strip), Reviews list (each: reviewer first-name + city, star row,
date, text; `Flag` ghost-link per review for abuse reporting per UC-11).

**Layout — desktop.** Two-column: left 60% (photo + bio + verification +
reviews), right 40% sticky card (name, badge, rating, rate, both CTAs
stacked, availability preview) — classic marketplace-listing pattern
so CTAs stay visible while scrolling reviews.

**Components.** Verified badge (large variant + "what does Verified
mean" tooltip trigger), star rating (large), rate display, primary +
secondary buttons, expandable verification checklist, review card,
availability mini-calendar (read-only), report/flag ghost link.

**States.** Loading (skeleton hero + section placeholders), not-found
(worker unpublished/suspended → 404-style "This profile isn't available"
page, not a broken card — RLS makes suspended workers vanish from
queries entirely per ADR-06, so this state is reachable via stale links/
bookmarks), populated (default), signed-out CTA variant (if visitor
isn't logged in, both CTAs still show but tapping either routes through
login first with a return-to-profile redirect, rather than hiding the
CTAs — never hide the conversion action behind an unexplained login
wall).

**Primary actions.** `Request interview` → APP-17 interview scheduling
(auth-gated). `Book appointment` → APP-13 book appointment form
(auth-gated, worker preselected). Review `Flag` → confirm dialog → admin
reviews-moderation queue.

---

## APP-13. Book appointment (temporary/hourly)

**Purpose.** UC-07 — multi-step booking form.

**Layout.** Stepper header ("Step 1 of 3": Details → Schedule → Review).
**Step 1 — Service details**: worker summary strip (photo+name+rate,
read-only, with a `Change` link back to directory), patient/service
name, age, gender, address (prefilled from the client's most recent
booking as a client-side convenience — no managed address store;
editable), notes/special instructions (textarea). **Step 2 — Schedule**: date
picker (calendar), requested time range (start/end time pickers).
(Recurring/"repeat weekly" is **cut from MVP** — `appointments` has no
recurrence columns and UC-07 doesn't call for it; a repeat is a fresh
booking. Re-add only behind a requirement + schema change.) **Step 3 —
Review**: summary card of all entered data + worker + computed estimated
cost + platform fee line (transparency per pricing page promise) + **two
consent checkboxes** (both required): (1) "I consent to sharing these
patient/service details with the assigned Muhafiz" and (2) a
**data-processing consent** — "I consent to Mehfooz Ghar processing this
data to fulfil my booking" with a visible policy-version reference (e.g.
"Privacy Policy v1.3") captured into a `consents` row at submit
(architecture inbox 2026-07-19, NFR §6) + `Submit request` primary button.
**Submitted state**: replaces the form with a confirmation panel —
shield-check illustration, "Request sent! [Worker name] will accept or
suggest a new time within a few hours," `View in dashboard` button,
secondary `Book another` link.

**Components.** Stepper, worker summary strip, input, textarea, date
picker, time picker, checkbox, review summary card, confirmation panel.

**States.** Per-step validation (can't advance with invalid/empty
required fields — inline errors), submitting (step 3 button spinner),
submitted (success panel above), error (submission failure — inline
banner on step 3, form data preserved, retry).

**Primary actions.** `Next` (step 1→2→3), `Back` (any step), `Submit
request` → submitted state → creates `appointment` row status=requested
per architecture §6.2. `View in dashboard` → APP-16 client dashboard.

---

## APP-14. Request permanent staff member

**Purpose.** UC-08.

**Layout.** Single-page form (not stepped — shorter than booking):
client/patient details (name, relationship, address), category (select
from full subcategory list), preferred worker (optional — searchable
autocomplete against directory, "Leave blank and we'll propose
candidates"), salary range (dual field, PKR/month), desired start date
(date picker), notes. `Submit request` primary button.
**Submitted state**: confirmation panel — "Your request is with our
placement team. We'll propose candidates within 3-5 business days,"
`View in dashboard` button.

**Components.** Input, select, searchable autocomplete, dual number
field, date picker, textarea, confirmation panel.

**States.** Default / validating / submitting / submitted / error.

**Primary actions.** `Submit request` → creates permanent-request row,
status=submitted → admin queue (APP-27). `View in dashboard` → APP-16.

---

## APP-15. Special-job request form

**Purpose.** UC-09 — client posts a custom/non-standard requirement.

**Layout.** Single-page form: job title/summary (short text), category
(select, with an "Other / not sure" option since this channel exists
*because* the need doesn't fit standard categories), description
(textarea, longer, with a hint: "Describe what you need help with — our
team will match you or reach out for more details"), preferred timeline
(select: ASAP / within a week / flexible), budget range (optional).
`Submit request` primary button. Submitted state matches APP-14's
pattern ("Our team will review and get back to you").

**Components.** Same form primitives as APP-14; reuses the confirmation
panel pattern for consistency across the three request-type screens
(book / permanent / special) so users learn the pattern once.

**States.** Default / validating / submitting / submitted / error.

**Primary actions.** `Submit request` → admin special-job queue
(within APP-27's queue tabs). `View in dashboard` → APP-16.

---

## APP-16. Client dashboard

**Purpose.** FR-15 — home base after login; surfaces everything
actionable at a glance.

**Layout — mobile.** Greeting header ("Good afternoon, Ayesha"),
notification bell top-right. **Upcoming appointments** section
(horizontal scroll of appointment cards, status chip visible, tap →
APP-18 detail). **Requests** section (permanent-staff + special-job
requests, status chips: Under review / Candidates proposed / Matched).
**Upcoming interviews** section (card: worker photo, scheduled time,
`Join` button enabled only within a join window — greyed with countdown
otherwise). **Quick actions** row: `Find a Muhafiz`, `Request permanent
staff`, `Special job`. Empty-state illustration + `Find a Muhafiz` CTA if
the client has zero activity yet (first-login state).

**Layout — desktop.** Left main column (appointments/requests/interviews
stacked as cards), right sidebar (quick actions + a small "recent address
from your last booking" autofill utility — a client-side convenience that
prefills the next booking form; **there is no managed address store**
(the schema deliberately has no addresses table — data-minimization,
architecture inbox 2026-07-19), so this is "reuse your last entry," not a
saved-addresses manager).

**Components.** Bottom tab bar (mobile), top nav (desktop), appointment
card, status chip, notification bell, quick-action buttons, empty state
illustration.

**States.** Loading (skeleton cards per section), empty (first-time
client, no bookings yet — full empty-state illustration + CTA replacing
all three sections), populated (default), error (a section fails to
load — that section shows an inline retry, other sections unaffected —
partial-failure isolation, not a full-page error).

**Primary actions.** Appointment card tap → APP-18. Request card tap →
request detail (reuses APP-18's timeline pattern, status-only, no
check-in/out). `Join` (interview) → APP-17 in-call. Quick actions → APP-9
/ APP-14 / APP-15. Bell → shared notification panel.

---

## APP-17. Interview scheduling + lobby + in-call

**Purpose.** UC-10 — the differentiator flow end-to-end, in three states
of one screen family.

**16a — Scheduling.** Triggered from worker profile `Request interview`.
Simple form: pick from worker's published availability slots (radio list
of date/time options, not a full calendar picker — reduces friction),
optional note to worker, `Request interview` button. Submitted →
"Waiting for [Worker] to confirm a slot" pending state on the client
dashboard interview card.

**16b — Lobby (pre-join).** Shown from the time the interview is
scheduled until the join window opens (15 min before start): card with
worker/client name, scheduled time, countdown ("Joins open in 2h 14m"),
camera/mic permission pre-check (browser permission prompt trigger +
visual device-check: camera preview thumbnail, mic level meter).

**Recording-consent UI (PECA legal requirement, not optional — architecture
inbox 2026-07-19, security-and-privacy.md §3).** Recording defaults to
**off**. Components, all present on this screen:
- **Request-recording control** — a checkbox either participant can raise
  ("Request that this interview be recorded"), with a policy-version
  reference ("Policy v1.3 · consent stored per participant").
- **Per-party consent state** — a two-row panel (You / the other party),
  each row a status chip: `Awaiting consent` (pending) → `Agreed`
  (verified). Recording can start **only when both rows read Agreed**;
  each grant/revoke writes an append-only `consents` row
  (`scope='recording'`, `reference_type='interview'`).
- **Always-visible recording indicator** — a chip shown at all times so
  state is never ambiguous: neutral `Not recorded` / `Not recorded —
  awaiting consent` when off, critical-red `● Recording` when both have
  agreed (design-system §6.5 chips; §2.3 tokens).
- **Revoke control** — a danger-outline "Revoke consent & stop recording"
  button, visible whenever recording is active; either party revoking
  drops the indicator back to `Not recorded` immediately and writes a new
  (revoking) `consents` row — revocation is a new row, never an edit.

**16c — In-call.** Full-bleed embedded Daily.co Prebuilt `<iframe>`
placeholder (labeled clearly in the prototype as
"[Daily.co Prebuilt embed]" since this is a design artifact, not a live
integration), persistent thin header above the frame showing
participant names + a **recording indicator** (red dot + "Recording" —
only shown if both consented; otherwise a neutral "Not recorded" chip is
always visible so the state is never ambiguous) + `Leave call` button.
Post-call: brief rating-less wrap-up card ("Interview ended. Ready to
book an appointment with [Worker]?") with CTAs into APP-13.

**Components.** Radio slot list, countdown, device-check preview,
consent dialog (two-button choice, explicit, no dark pattern default-
to-yes), video iframe placeholder, recording indicator chip, wrap-up
card.

**States.** 16a: default/submitting/submitted. 16b: waiting-for-slot,
countdown-active, join-window-open (`Join now` button enables), consent
pending/answered. 16c: connecting, in-call, participant-left (other side
disconnected — shows a "waiting for [name] to rejoin" banner, doesn't
end the call), ended, **fallback state**: if Daily room creation failed
server-side, this screen instead renders a plain "Join external call"
link card per ADR-07 fallback — specced as an explicit alternate state,
not an error.

**Primary actions.** Slot select → submit. `Join now` → 16c. Consent
Yes/No → logged, proceeds to 16c either way. `Leave call` → wrap-up card.

---

## APP-18. Client — appointment detail with shift timeline, rating & payment confirmation

**Purpose.** UC-07 lifecycle tracking + UC-11 + UC-15, combined per the
brief's single "appointment detail" entry.

**Layout.** Header: worker summary strip + current status chip (large).
**Shift status timeline** (vertical stepper, not a map — per feasibility
§2 MVP substitutes GPS-stamped statuses for live tracking): Requested →
Accepted → On the way → Arrived → Checked out → Completed, each node
shows a timestamp once reached, greyed/pending nodes ahead. Patient/
service details recap (collapsed by default). **Payment section**
(appears once status=completed): amount, method shown once worker marks
paid ("Worker marked this paid via Cash on [date]"), `Confirm payment`
primary button for the client (or `Dispute` ghost link → opens a reason
field → admin queue). **Rate & review section** (appears once
status=completed and not yet rated): inline prompt card → opens APP-19
modal.

**Components.** Worker summary strip, status chip, vertical timeline
stepper, collapsible detail panel, payment confirmation card, rate-
prompt card.

**States.** Each lifecycle stage is its own visual state of the timeline
(the spec above enumerates all nodes); dispute-flagged state (payment
section replaced by "Under review by our team" pending chip); cancelled
state (timeline truncates with a red "Cancelled" terminal node + reason
text).

**Primary actions.** `Confirm payment` → marks confirmed, triggers
commission-calc per architecture §6.4. `Dispute` → reason form → admin
queue. Rate prompt tap → APP-19 modal.

---

## APP-19. Rate & review (modal/flow)

**Purpose.** UC-11.

**Layout.** Modal (not full page — keeps the client on the appointment
detail context): worker photo+name header, large tappable 5-star input,
text feedback textarea ("Tell other families about your experience"),
optional tag chips (multi-select: Punctual / Gentle with patient /
Professional / Great communication — speeds up review-writing for
low-effort users), `Submit review` primary button, `Skip for now` ghost
link (rating is encouraged, never forced-blocking of other app use).

**Components.** Modal, large star input, textarea, multi-select chip
group, primary + ghost button.

**States.** Default (0 stars selected, submit disabled until ≥1 star),
filled, submitting, submitted (modal closes, appointment detail's rate-
prompt card replaced by the submitted review inline), error (inline
banner in modal, retry).

**Primary actions.** `Submit review` → writes review, updates worker's
aggregate rating, closes modal. `Skip for now` → closes modal, prompt
card persists on the appointment for later.

---

## APP-20. Worker dashboard

**Purpose.** FR-15, worker side — the highest-stakes screen for the
low-digital-literacy audience; also the screen demonstrated RTL-mirrored
in the prototype per the design brief.

**Layout — mobile.** Greeting header with worker photo. **Appointment
requests** section (cards needing action first, sorted to top): each
shows patient/service summary, requested date/time range, **Accept /
Reject** button pair (equal size, Accept = primary, Reject = outline-
danger) — Urdu-paired labels directly on the buttons per brief
requirement: `Accept` / "قبول کریں" as a caption under the button label,
`Reject` / "مسترد کریں". **Today's shifts** section (accepted
appointments happening today, with check-in/out quick actions —
deep-links to APP-22). **Earnings summary** card (this week's confirmed
payments total, PKR). **Rating** card (current average + review count).
Bottom tab bar: Dashboard · Requests · Shifts · Earnings · Profile.

**Layout — desktop.** Two-column: requests+shifts main column, earnings+
rating sidebar cards.

**RTL mirrored variant** (prototype file `worker-dashboard-rtl` view via
toggle): entire layout mirrors — bottom tab bar order reverses, Accept/
Reject button order reverses (Accept stays visually primary/first-in-
reading-order which is now the right side), status chip icon moves to
text's inline-end, numeric PKR amounts and dates stay LTR-isolated per
design-system §8, Urdu becomes the primary label with English as the
paired caption (label priority flips, not just direction).

**Components.** Appointment request card (Accept/Reject variant, Urdu-
paired buttons), shift card, earnings stat card, rating stat card,
bottom tab bar, status chip.

**States.** Loading, empty (no pending requests — reassuring copy, not
alarming: "No new requests right now. We'll notify you the moment
someone books"), populated, error (partial-section isolation as in
APP-16).

**Primary actions.** `Accept` → opens a slot-confirmation micro-step
(worker picks/confirms the concrete time within the requested range per
UC-07) → status=accepted, notifies client. `Reject` → optional reason
select → status=rejected, notifies client. Shift card `Check in` /
`Check out` → APP-22. Bottom tabs → respective sections.

---

## APP-21. Worker profile editor

**Purpose.** UC-13.

**Layout.** Form sections (accordion on mobile, all-visible on desktop):
Photo (upload/replace, circular crop preview), Bio (textarea, character
counter, English + optional Urdu bio field pair), Categories & rates
(multi-select of approved subcategories with a per-category rate field —
workers can only select from categories admin approved them for at
application time, shown as locked/available vs. greyed/not-approved with
a "Contact admin to add a category" note), Availability (weekly
grid — day rows × time-block toggles, simple tap-to-toggle 2-hour
blocks, not a full calendar UI), Service areas (multi-select of Lahore
areas/towns). `Save changes` primary button, sticky on mobile.

**Components.** Accordion, photo upload w/ crop, textarea w/ counter,
locked vs. active category chip, rate input, availability grid, area
multi-select, sticky save button.

**States.** Default/editing, unsaved-changes indicator (dot on the tab/
section), saving, saved (toast confirmation), validation error (e.g.
rate below platform minimum — inline).

**Primary actions.** `Save changes` → persists, toast confirms. Photo
upload → signed URL flow (per architecture, though shown here as a
simple picker in the design artifact).

---

## APP-22. Worker appointment detail with check-in / check-out

**Purpose.** UC-14 — worker's side of the shift-status timeline.

**Layout.** Client/patient summary card (name, address with a static
map-pin preview image — not live tracking, per feasibility §2), same
vertical timeline component as APP-18 but with worker-facing action
buttons injected at the current node: `On my way` → `Arrived` →
`Checked out`, each a large full-width button (48px+, one visible at a
time matching current state, previous ones show as completed ticks).
Each check-in action requests browser geolocation permission and stamps
the timeline node with a short "captured near [approximate area]" note
(never a precise address re-displayed, since the worker already has the
address — this is a trust/audit stamp, not navigation). Payment section:
`Mark as paid` button (opens amount + method select + optional proof-
photo upload) once status=completed.

**Components.** Client summary card, static map-pin preview image,
vertical timeline (shared with APP-18), large state-action button,
payment-marking form.

**States.** Each timeline stage; geolocation-denied state (button still
works, timestamp captured without location, small notice shown — never
block the core action on a permission the worker might decline);
payment-marked-pending-client-confirmation state.

**Primary actions.** State-action button → advances timeline, notifies
client (per architecture §6.2). `Mark as paid` → payment form → pending
client confirmation.

---

## APP-23. Worker application status (pending / approved / rejected)

**Purpose.** UC-01 postcondition + UC-12 outcome — the applicant has no
account yet, so this is a **status-lookup page**, not a dashboard (per
requirements §3 correction: no logged-in redirect on submission).

**Layout.** Single centered card, no nav shell (applicant isn't
authenticated). Reached via the confirmation link sent by email/SMS after
submission, or a "Check my application status" link on the login page.
**Pending state**: shield-clock illustration, "Your application is under
review," a simple non-technical checklist showing which stage it's at
(Documents received ✓ / Verification in progress… / HR interview
scheduled or pending / Decision) — reassuring, no raw internal statuses.
**Approved state**: shield-check illustration, "You're approved,
[Name]!" + `Set up your password` primary button (this is the moment the
Auth admin invite per architecture §6.1 is redeemed). **Rejected state**:
neutral (not shaming) framing — "We're not able to move forward with
your application right now" + the admin-provided reason in plain
language + a `Questions? Contact us` link — deliberately calm tone,
consistent with the sibling project's "no shame-based messaging"
principle even though Mehfooz Ghar's own brief doesn't restate it
explicitly; it's good practice regardless.

**Components.** Status illustration (per state), simple checklist,
primary button (approved only), contact link (rejected only).

**States.** pending / approved / rejected — three fully distinct visual
treatments as described (this screen's "states" *are* its content, per
the brief's UC-12 outcome).

**Primary actions.** Approved: `Set up your password` → password-setup
form → APP-20 worker dashboard. Rejected: `Contact us` → mailto/contact.

---

## APP-24. Admin dashboard

**Purpose.** Landing screen for admin/HR/owner roles — queues overview +
KPIs, per brief. **Owner role** (FR-1, read-only analytics) has no
separate screen in MVP by design: the owner sees this same dashboard's
KPI/stat cards in a **read-only** variant (queue-action controls and the
sidebar's write surfaces — Applications review actions, Categories,
Workers CRUD — are hidden or disabled for `owner`), confirmed against the
Analyst inbox note (2026-07-19). A dedicated owner analytics surface is
post-MVP.

**Layout.** Desktop-oriented (admin has no mobile bottom-tab shell per
design-system §6.7) — left sidebar nav (Applications · Verifications ·
Appointments · Requests · Workers · Reviews · Payments · Settings),
top bar (search, admin avatar menu). Main area: KPI stat-card row
(Pending applications, Open appointments today, Active workers,
This month's commission — using the stat card from design-system §6.3),
below: **queue-count cards** linking into each queue (Applications
needing review: N, Appointments awaiting worker response: N, Permanent
requests in triage: N, Reviews flagged: N), each card's count badge in
`--color-pending` if >0.

**Components.** Sidebar nav, stat card, queue-count card, top bar with
search.

**States.** Loading (skeleton KPIs), populated, all-clear (queue counts
all zero — shown positively, "All caught up," not as an empty-state
apology).

**Primary actions.** Queue card tap → respective queue screen (APP-25 /
APP-26 / APP-27 / APP-28). Sidebar nav → same destinations directly.

---

## APP-25. Application review screen

**Purpose.** UC-12 — the highest-trust-stakes screen in the product.

**Layout.** Two-column desktop layout: left = applicant summary +
**document viewer** (tabs: CNIC front/back, selfie, certificates). The
viewer follows a strict **short-TTL signed-URL pattern** (architecture
inbox 2026-07-19, §7): selecting a tab **fetches a fresh signed URL on
demand** and renders the image/PDF **inline** (zoomable) — the URL is
never rendered as a durable/downloadable/right-click-saveable link, never
copied into the DOM as an `href`, and never persisted or logged. A
visible "Link expires in m:ss" chip and a trust line ("Opened via a fresh
short-TTL signed link — not downloadable, not copyable, never persisted")
make the handling legible; re-opening a tab after expiry re-fetches a new
signed URL. Right = **verification action panel**:
CNIC verification recorder (method select: Manual e-Verisys / SMS 8009,
result select: Match/No match/Inconclusive, reference number field,
note textarea, `Record check` button — writes an insert-only
`verifications` row per ADR-08, so once recorded it displays as a
timestamped read-only log entry below the form, not an editable field),
credential check recorder (same pattern, for PNC/council registration on
healthcare applicants — conditionally shown based on applied category),
HR interview outcome recorder (links to schedule via the same interview
flow as APP-17, then a simple Pass/Fail select + notes once conducted).
Bottom action bar (sticky): `Approve` primary button (disabled until
required checks are recorded — a visible checklist state, not a silent
disable) and `Reject` danger button (opens a required-reason textarea
before confirming, per FR-3 audit trail).

**Components.** Document viewer/tabs, verification-record form (repeated
per check type), read-only verification log entries, gated action bar,
reject-reason dialog.

**States.** Documents loading, checks-in-progress (partial — some
recorded, some not, `Approve` stays disabled with a tooltip listing
what's missing), all-checks-passed (Approve enables), approved
(read-only view of a completed application, all logs visible), rejected
(read-only, reason visible).

**Primary actions.** `Record check` (×3 types) → insert-only rows.
`Approve` → triggers `approve-worker` Edge Function flow per architecture
§6.1 (account creation + profile publish + notify). `Reject` → status +
reason, no account created, applicant sees APP-23 rejected state.

---

## APP-26. Workers management table

**Purpose.** UC-14/FR-14 — admin CRUD + suspend/terminate over published
workers.

**Layout.** Full-width data table (design-system §6.8): columns Photo+
Name, Category, City, Rating, Status (Active/Suspended chip), Joined
date, row actions (kebab: View profile / Edit / Suspend / Terminate).
Top bar: search-by-name, category filter, status filter, `Export`
ghost button (owner/admin convenience, CSV). Suspend/Terminate open a
confirmation dialog **requiring a reason** (textarea, required) before
confirming — mirrors the reject-reason pattern from APP-25 for
consistency and auditability.

**Components.** Data table, filter/search bar, status chip, confirm
dialog w/ required reason field.

**States.** Loading (skeleton rows), populated, empty (search/filter
yields nothing — "No workers match" inline), row-action confirming
(dialog open).

**Primary actions.** Row kebab actions as listed. Search/filter →
re-query table.

---

## APP-27. Appointments & permanent-request queues

**Purpose.** FR-6/FR-7 admin oversight — combined per brief ("Appointments
& permanent-request queues" is one listed screen with two queue tabs).

**Layout.** Tab bar: `Hourly appointments` / `Permanent requests` /
`Special jobs` (three lifecycle families, one shared table shell). Each
tab: data table filtered to that type, status column using the shared
status-chip vocabulary from design-system §6.5, columns adapted per type
(appointments: client/worker/date/status; permanent requests:
client/category/status/candidates-proposed-count; special jobs:
client/title/status). Row click → read-only detail drawer (slide-in
panel, not full navigation) showing the same timeline pattern as
APP-18/APP-22 in admin read-only mode, plus an admin-only `Intervene`
action (for disputes flagged from APP-18) and, for permanent requests, a
`Propose candidate` action opening a worker-search picker (reuses
APP-11's search/filter pattern in a modal).

**Components.** Tab bar, data table (per-type columns), detail drawer,
timeline (read-only), candidate-picker modal (reuses directory search).

**States.** Per-tab loading/populated/empty, drawer open/closed,
dispute-flagged rows highlighted (`--color-critical` left bar in the
table, consistent with the appointment-card left-bar pattern).

**Primary actions.** Tab switch, row click → drawer, `Propose candidate`
→ picker → writes proposal, `Intervene` → resolution form.

---

## APP-28. Reviews moderation, payments/commission ledger

**Purpose.** UC-11 moderation + FR-12 ledger — combined per brief.

**Layout.** Tab bar: `Reviews` / `Payments & commission`.
**Reviews tab**: table of flagged reviews (reviewer, worker, rating,
excerpt, flag reason, date) — row action `Hide review` (danger, reason
required) / `Dismiss flag` (outline) — hidden reviews stay in the table
with a `Hidden` neutral chip rather than disappearing, preserving the
audit trail.
**Payments & commission tab**: table of completed-and-confirmed
appointments with amount, method, commission rate applied (per service
family), commission owed, invoice status (Invoiced/Paid/Overdue chip).
Summary stat-card row above the table: This month's gross bookings,
Commission earned, Overdue commission (flagged in `--color-critical` if
>0). `Mark invoiced` / `Mark collected` row actions.

**Components.** Tab bar, data table (both variants), stat-card row,
status/invoice chip, row action buttons.

**States.** Loading/populated/empty per tab, dispute rows highlighted.

**Primary actions.** `Hide review` / `Dismiss flag`. `Mark invoiced` /
`Mark collected` on ledger rows.

---

## APP-29. Admin — category / subcategory management

**Purpose.** FR-14 (admin CRUD over categories/subcategories). Flagged by
the Analyst inbox (2026-07-19): the admin sidebar listed no category
surface though the schema (`categories`, `subcategories`) supports it.
Lives as its own sidebar item ("Categories"), between Payments and
Settings.

**Layout.** Desktop admin shell (sidebar + top bar; no mobile bottom
tabs, per design-system §6.7). Top bar: page title + `+ Add subcategory`
primary button (opens a form drawer: name, slug, parent family/category,
description, display order). Main area: **two family panels side by
side** (Healthcare / Home & Office Staff), each a card containing a data
table of its subcategories — columns: Subcategory name, slug, active-
worker count, row `Edit` ghost action. Editing opens the same drawer
prefilled.

**Deletion stance.** Subcategories are **never hard-deleted** (published
workers and historical appointments reference them via
`worker_subcategories` / `appointments.subcategory_id`, all `on delete
restrict`); the destructive action is **Deactivate** (hides it from the
public browse funnel while preserving references), matching the schema's
status-over-delete philosophy. Every create/edit/deactivate writes an
`admin_actions` audit row.

**Components.** Sidebar nav, family panel card, data table, add/edit form
drawer, ghost row actions, confirm dialog (deactivate, reason optional).

**States.** Loading (skeleton tables), populated, drawer open (add/edit),
deactivate-confirming. Family is a fixed 2-value enum (`service_family`)
— families are **not** user-creatable in MVP (only subcategories are), so
there is no "add family" affordance.

**Primary actions.** `+ Add subcategory` → drawer → insert. Row `Edit` →
drawer → update. Deactivate → confirm → status flip + audit row.

---

## Shared patterns (used across multiple screens above, specced once)

### S-1. Notification center

**Purpose.** FR-11 in-app notifications, backed by Realtime per
architecture §5.

**Layout.** Slide-in panel (desktop, anchored under the bell) / full-
screen sheet (mobile). List of notification rows: icon (contextual —
calendar for appointment events, shield for verification events, star
for new review), text, relative timestamp, unread = left accent bar +
bold text + `--color-primary-50` row tint, read = plain. `Mark all read`
ghost link at top. Empty state: "You're all caught up" + subtle
illustration.

**States.** Loading, populated (mixed read/unread), empty, error
(retry inline).

**Primary actions.** Row tap → navigates to the relevant screen
(appointment detail, application status, review, etc.) and marks read.
`Mark all read`.

### S-2. Empty states (general pattern)

Every list/dashboard screen above references this pattern rather than
repeating it: a centered flat illustration (design-system §5 style,
scaled ~120px), one-line reassuring headline (never "Nothing here" —
always contextual: "No appointments yet," "No new requests right now"),
one-line supporting text, and — where a next action exists — a single
primary or outline CTA. Never more than one CTA in an empty state
(avoid decision paralysis at a low-engagement moment).

### S-3. Error states (general pattern)

Two tiers, used consistently: **inline/partial** (a single section or
card fails — shown as a small card with a warning-tinted icon, one line
of plain-language text, `Retry` outline button; rest of the page
unaffected) and **full-page** (the whole route fails to load — centered
illustration, "Something went wrong on our end," `Retry` primary button,
`Go to dashboard` ghost link as an escape hatch). Never show raw error
codes or stack traces; a `Details` disclosure triangle may reveal a
correlation ID for support purposes only.

### S-4. Mobile navigation pattern

Client and worker app shells use the **bottom tab bar** (design-system
§6.7); admin uses a **desktop sidebar** with a mobile fallback hamburger
drawer (admin usage is assumed desktop-first — document review and
verification work is not comfortably done on a phone). Marketing site
(MKT) uses a standard top nav + mobile hamburger, no bottom tab bar
(anonymous browsing doesn't warrant persistent app-style chrome).

---

## Navigation map (screen-to-screen, condensed)

```
MKT home ─┬─> APP browse categories ─> APP subcategories ─> APP directory ─> APP worker profile ─┬─> APP book appointment ─> submitted ─> APP client dashboard
           │                                                                                       └─> APP interview scheduling ─> lobby ─> in-call ─> APP book appointment
           ├─> APP apply as Muhafiz (multi-step) ─> submitted ─> APP application status (pending → approved ─> password setup ─> APP worker dashboard | rejected)
           ├─> APP login ─┬─> APP client dashboard
           │              ├─> APP worker dashboard
           │              └─> APP admin dashboard ─> APP application review | APP workers table | APP appointments/requests queues | APP reviews/payments
           └─> APP client signup (+ OTP) ─> APP client dashboard

APP client dashboard ─┬─> APP appointment detail (timeline, rating, payment)
                       ├─> APP request permanent staff / APP special job ─> submitted
                       └─> S-1 notification center

APP worker dashboard ─┬─> APP worker appointment detail (check-in/out, mark paid)
                       ├─> APP worker profile editor
                       └─> S-1 notification center

APP admin dashboard ─> [application review | workers table | appointments & requests queues | reviews & payments] (all cross-linked via S-1 and dispute flags)
```

Full user-journey flowcharts (with branching/decision points): see
`design/user-flows.md`.
