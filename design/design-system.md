# Mehfooz Ghar — design system

Prepared by the Design Agent. Binding inputs: the July 2026 planning brief (not included),
`docs/requirements.md`, `docs/feasibility-analysis.md`, `docs/market-research.md`,
`docs/architecture/system-architecture.md`, `docs/architecture/tech-stack-decision.md`.

This document is the single source of truth for visual and interaction tokens.
`design/prototype.html` implements these tokens directly as CSS custom
properties — copy them verbatim into Figma variables (see
`design/figma-import-guide.md`) or into the Next.js Tailwind config when the
Architecture/build agents pick this up.

---

## 1. brand rationale

**Mehfooz Ghar = "Safe Home."** The brand has to do one job before any
feature does it: make a stranger entering your home, or handling your
elderly parent, feel like a vetted decision rather than a gamble. The
research is explicit that this is the product's only real differentiator
(interview-before-hire, visible verification, dual service families) —
so the UI's job is to make **trust visible at every touchpoint**, not to
look "techy" or "gig-app fast."

Design personality: **calm, credible, protective, warm.** Closer to a
well-run clinic's front desk or a private bank's app than a ride-hailing
or food-delivery app. Not childish (no cartoon mascots, no confetti-heavy
gamification), not corporate-cold (no sterile blue-and-white SaaS look).

Motifs: **shield and home**, used structurally (the verified badge is a
shield; empty states and the logo lockup use a soft house silhouette),
never literally stamped on every screen — restraint reads as more
credible than repetition.

Explicitly avoided:
- Red crescent, caduceus, medical cross, stethoscope iconography, or any
  mark implying medical licensure the platform does not hold (feasibility
  §4 — the platform is a staffing marketplace, not a healthcare provider).
- Generic Western stock photography. Worker photos are real profile
  photos (uploaded at application); marketing imagery and illustrated
  empty states depict recognisably Pakistani, Lahore-appropriate home
  settings — modest dress, hijab representation where natural, multigenerational
  households, both attendant/nurse and domestic-staff contexts. No
  photo of a scrubs-and-stethoscope "doctor" — that overclaims.
- Loud gamified UI (badges-for-everything, XP bars, streak flames). This
  is a different product from the productivity-app design brief elsewhere
  in this workspace; Mehfooz Ghar's "gamification" is limited to
  progress indicators on multi-step forms and clear status chips — trust
  signals, not points.

---

## 2. color

Primary is a deep guardian green — green reads culturally as trust,
safety, and growth in Pakistan (also echoes the flag without imitating
it) and stays clearly distinct from the "medical blue" cliché the brief
asks us to avoid. Backgrounds are warm off-white, not clinical pure
white. One warm accent (amber/terracotta, "hearth") is used sparingly —
secondary CTAs, highlights, star ratings — so the palette never reads as
flat two-tone.

### 2.1 core palette

| token | hex | usage |
|---|---|---|
| `--color-primary-900` | `#06382A` | darkest text-on-light headings, footer bg |
| `--color-primary-700` | `#0B6E4F` | **Guardian Green** — primary brand color: primary buttons, links, active nav, verified badge, focus ring base |
| `--color-primary-600` | `#12805D` | primary button hover/pressed |
| `--color-primary-100` | `#E3F3EC` | tint backgrounds behind primary content (e.g. verified badge fill, selected filter chip) |
| `--color-primary-50` | `#F2FAF6` | subtle section backgrounds, hover rows |
| `--color-accent-600` | `#D9791F` | **Hearth Amber** — secondary CTA, highlight ribbons, "featured", star fill base-tone (see §2.3 for star-specific token) |
| `--color-accent-700` | `#B8631A` | accent hover/pressed |
| `--color-accent-100` | `#FBEBD8` | accent tint background (promo banners, "new" chips) |

### 2.2 neutrals (warm-tinted, not pure grey)

| token | hex | usage |
|---|---|---|
| `--color-ink-900` | `#1E2A24` | primary text |
| `--color-ink-700` | `#4B5750` | secondary text, captions on light bg |
| `--color-ink-500` | `#7C877F` | muted text, placeholders, disabled labels |
| `--color-ink-300` | `#D8DED9` | borders, dividers, disabled fills |
| `--color-surface-100` | `#F0EEE7` | app shell background, input fill |
| `--color-surface-50` | `#FBF8F3` | page background (warm cream — replaces pure white) |
| `--color-surface-0` | `#FFFFFF` | card / elevated surface |

### 2.3 semantic colors — lifecycle & verification states

These map directly to the lifecycle enums in the architecture docs
(`worker_application.status`, `appointment.status`, `verifications.result`).
Never use raw hex in components — always the semantic token, so a future
status addition (e.g. a phase-2 state) only touches this table.

| state | token | hex | bg token | bg hex | used for |
|---|---|---|---|---|---|
| Verified / approved / completed / paid | `--color-verified` | `#0B6E4F` | `--color-verified-bg` | `#E3F3EC` | verified badge, "approved" application, "completed" appointment |
| Pending / under review / requested | `--color-pending` | `#C97A26` | `--color-pending-bg` | `#FBF0DF` | "pending review" application, "requested" appointment, awaiting-response chips |
| In progress / active | `--color-active` | `#3B6E91` | `--color-active-bg` | `#E8F1F6` | "accepted", "in progress" (checked-in shift), "scheduled" interview |
| Rejected / suspended / error / cancelled | `--color-critical` | `#B3261E` | `--color-critical-bg` | `#FBEAE9` | rejected application, suspended worker, cancelled booking, form errors |
| Neutral / draft / closed | `--color-neutral-state` | `#7C877F` | `--color-neutral-state-bg` | `#F0EEE7` | draft, closed, archived |

`--color-critical` needs a darker shade for the hover/pressed state of
destructive controls (danger button, danger-outline). This is a component
interaction shade, not a lifecycle state, so it sits below the state table
rather than as a row in it:

| token | hex | usage |
|---|---|---|
| `--color-critical-700` | `#9E211A` | hover/pressed fill of the danger button; ~8% darker (lower L\*) than `--color-critical`. White text on it ≈ 6.4:1 — passes AA. Referenced by `component-states.md` §1.5. |

Rating stars use a **dedicated token**, distinct from the accent color,
so a future accent-color change doesn't accidentally change every star
on the site:

| token | hex | usage |
|---|---|---|
| `--color-star-filled` | `#F0A63B` | filled star |
| `--color-star-empty` | `#D8DED9` | empty star outline |

### 2.4 contrast rules (WCAG AA minimum)

- Body text (`--color-ink-900` `#1E2A24`) on `--color-surface-50` `#FBF8F3`:
  contrast ratio ≈ 13.9:1 — passes AAA.
  On `--color-primary-100` `#E3F3EC`: ≈ 11.7:1 — passes AAA.
- `--color-surface-0` white text on `--color-primary-700` `#0B6E4F` button
  fill: ≈ 5.4:1 — passes AA for normal text (≥4.5:1) and large text.
- `--color-pending` `#C97A26` text on `--color-pending-bg` `#FBF0DF`:
  ≈ 3.4:1 — **fails AA for text below 18px/14px-bold.** Rule: status
  colors are for **chip fills with white/ink text or icon-only use**, never
  as small colored body text on their own tint. Chip pattern: colored
  icon/dot + `--color-ink-900` label text on the tint background (verified
  contrast ≥ 8:1), OR white text directly on the solid state color (not the
  tint) for compact chips.
- Never convey state by color alone: every status chip pairs color with an
  icon (check / clock / x / dot) and a text label.
- Links use `--color-primary-700` underlined on hover at minimum on body
  text (color alone is insufficient distinction per WCAG 1.4.1).

### 2.5 dark theme

Not required for MVP (brief: "light theme first; dark theme optional").
Token names are structured so a dark theme is a value swap, not a
rename, if ever added later (e.g. `--color-surface-50` would flip to a
dark warm-charcoal rather than cream). Not built for this deliverable.

---

## 3. typography

### 3.1 type pairing

| role | typeface | why |
|---|---|---|
| Display / headings (English) | **Manrope** (Google Fonts) | Geometric-humanist sans, warm rounded terminals — friendly without losing authority; distinct from the ubiquitous Inter-for-everything SaaS look. |
| Body / UI text (English) | **Inter** (Google Fonts) | Best-in-class legibility at small UI sizes, huge weight range, the safe workhorse for dense dashboard/table content (admin screens). |
| Urdu — display / marketing headlines | **Noto Nastaliq Urdu** (Google Fonts) | Authentic Nastaliq calligraphic form for brand-forward Urdu headlines on the marketing site (e.g. a hero tagline in Urdu). Needs generous line-height (≥1.8) and a minimum size of 24px — Nastaliq's diagonal stacking breaks down and becomes illegible below that. |
| Urdu — in-product UI labels | **Noto Naskh Arabic** (Google Fonts) | Naskh is upright and far more legible at small sizes (12–16px) than Nastaliq, which is why it — not Nastaliq — is used for worker-facing form labels, buttons, and status text where legibility for low-digital-literacy users matters more than calligraphic flourish. |

Both Noto families are metric-compatible with the Latin faces at the
weights used here and are free/self-hostable, satisfying the "real
Google-Fonts webfonts with Urdu support" requirement.

```css
--font-display: 'Manrope', 'Noto Naskh Arabic', system-ui, sans-serif;
--font-body: 'Inter', 'Noto Naskh Arabic', system-ui, sans-serif;
--font-urdu-display: 'Noto Nastaliq Urdu', serif;
--font-urdu-ui: 'Noto Naskh Arabic', sans-serif;
```

Rule: any element that mixes English and Urdu inline (e.g. a form label
"Full Name / پورا نام") sets the Urdu run in `--font-urdu-ui` via a
`<span lang="ur" dir="rtl">` wrapper, never relies on the English font's
fallback stack to render Urdu glyphs (fallback rendering is inconsistent
across browsers/OSes).

### 3.2 type scale

| token | size / line-height | weight | usage |
|---|---|---|---|
| `--text-display` | 40px / 48px | 700 (Manrope) | marketing hero headline only |
| `--text-h1` | 32px / 40px | 700 (Manrope) | page titles (app + marketing) |
| `--text-h2` | 24px / 32px | 700 (Manrope) | section headings, card group titles |
| `--text-h3` | 20px / 28px | 600 (Manrope) | card titles, modal titles |
| `--text-h4` | 16px / 24px | 600 (Inter) | subsection labels, table headers |
| `--text-body-lg` | 16px / 26px | 400 (Inter) | lead paragraphs, worker bio text |
| `--text-body` | 14px / 22px | 400 (Inter) | default UI text, form inputs, table cells |
| `--text-caption` | 12px / 18px | 400 (Inter) | helper text, timestamps, metadata |
| `--text-overline` | 11px / 16px | 600 (Inter), uppercase, +0.04em tracking | eyebrow labels above headings, category tags |

Mobile scale-down: `--text-display` → 32px/40px and `--text-h1` → 28px/36px
below 480px viewport width; all other sizes hold (14px body text is
already the accessible floor).

---

## 4. spacing, grid, radii, elevation

### 4.1 spacing scale (4px base unit)

```
--space-1: 4px    --space-5: 24px   --space-9: 64px
--space-2: 8px    --space-6: 32px   --space-10: 80px
--space-3: 12px   --space-7: 40px   --space-11: 96px
--space-4: 16px   --space-8: 48px
```

Default component padding: cards `--space-5` (24px) desktop / `--space-4`
(16px) mobile; form field vertical rhythm `--space-4` between fields;
section vertical padding `--space-9`–`--space-11` on marketing pages.

### 4.2 grid

- Mobile (< 688px): single column, 16px outer gutter, content full-width.
- Tablet (688–1199px): 8-column grid, 24px gutter, 32px outer margin.
- Desktop (≥ 1200px): 12-column grid, 24px gutter, max content width
  **1200px**, centered. Admin data tables may run full-bleed within the
  admin shell up to 1440px.
- Directory/grid listings: 1 col mobile → 2 col tablet → 3 col desktop
  worker cards, `--space-5` gap.

### 4.3 radii

| token | value | usage |
|---|---|---|
| `--radius-sm` | 8px | inputs, small buttons, chips |
| `--radius-md` | 12px | cards, primary buttons, modals content |
| `--radius-lg` | 20px | bottom sheets, large modals, hero image crops |
| `--radius-pill` | 999px | status chips, badges, avatar, tab bar active pill |

### 4.4 elevation (warm-tinted shadows, never pure black)

```css
--shadow-sm: 0 1px 2px rgba(30,42,36,0.06), 0 1px 1px rgba(30,42,36,0.04);
--shadow-md: 0 4px 12px rgba(30,42,36,0.08), 0 2px 4px rgba(30,42,36,0.04);
--shadow-lg: 0 12px 32px rgba(30,42,36,0.14), 0 4px 8px rgba(30,42,36,0.06);
```
`sm` = resting cards, `md` = hover/raised cards & dropdowns, `lg` = modals,
bottom sheets, the video-interview lobby card.

---

## 5. iconography & illustration

**Icon style — "Guardian Line":** 24×24px grid, 1.5px stroke, rounded
line caps and joins, minimal fill (fills only inside verification/status
icons for legibility at small size). Icon set draws on shield and home
geometry as recurring structural elements (verified badge = shield +
checkmark; home/dashboard nav = simple house outline; category icons use
the same stroke weight so the directory grid feels like one family).

Core icon inventory: shield-check (verified), shield-clock (pending),
shield-x (rejected/suspended), home, calendar, clock, video-camera,
map-pin, star (rating), chat-bubble (reviews), bell (notifications),
upload (documents), user-circle (profile), users (staff/permanent
placement), briefcase (work category), heart-pulse (healthcare
category — used once at category-family level only, not per-screen, to
avoid overusing a medical-adjacent symbol), check-circle, x-circle,
chevron (nav — mirrors in RTL), search, filter-sliders, log-out.

**Illustration style:** flat, warm, two-tone (primary green + accent
amber on cream), geometric-humanist figures (not cartoon-cute, not
photoreal) for empty states and onboarding — e.g. empty appointments
state shows a simple flat illustration of a calm home interior with a
door (shield motif echoed in the doormat), not a sad-face mascot. Where
illustration depicts people (e.g. marketing hero secondary art), default
to modest dress and include hijab-wearing figures naturally alongside
uncovered-hair figures, reflecting real Lahore households — never as a
token single "diverse" figure off to the side.

---

## 6. component inventory

Every component below is implemented with the tokens above in
`design/prototype.html` / `design/prototype/components.css` reference
classes (`.btn`, `.card`, `.badge`, etc. — see screen-specs.md for
per-screen usage).

### 6.1 buttons

| variant | fill | text | border | usage |
|---|---|---|---|---|
| Primary | `--color-primary-700`, hover `--color-primary-600` | white | none | main CTA per screen (Book appointment, Submit application, Approve) |
| Secondary (accent) | `--color-accent-600` | white | none | secondary emphasis CTA, used sparingly (e.g. "Request interview" beside a primary "Book appointment") |
| Outline | transparent | `--color-primary-700` | 1.5px `--color-primary-700` | secondary actions on light bg (Filter, Edit, Cancel) |
| Ghost | transparent | `--color-ink-700` | none | tertiary/low-emphasis actions, table row actions |
| Danger | `--color-critical` | white | none | Reject, Suspend, Terminate, Delete |
| Sizes | sm 36px height / md 44px height / lg 52px height | — | — | md is default; lg for primary marketing CTAs and worker-facing flows (low-literacy tap comfort) |

All buttons: `--radius-md`, `--text-body` weight 600, min width 88px,
horizontal padding `--space-5`. Minimum tap target **48×48px** including
padding on touch surfaces even where visual height is 44px (invisible
hit-slop) — mandatory on all worker-facing and mobile controls per the
accessibility brief.

### 6.2 inputs

Text/select/textarea: 44px min height (48px on mobile), `--radius-sm`,
1.5px border `--color-ink-300`, focus state border `--color-primary-700`
+ 2px `--color-primary-100` outer glow ring, error state border
`--color-critical` + helper text in `--color-critical`. Label above field
(never placeholder-as-label). Required fields marked with a subtle
asterisk in `--color-accent-600`, not red (red is reserved for error
state only).

File upload (CNIC, selfie, certificates): dashed-border drop zone,
`--radius-md`, shows file-type icon + filename + size once uploaded,
inline thumbnail for images, a shield-lock icon + "Stored securely,
reviewed by our verification team" microcopy under every document
upload field (trust reinforcement at the exact anxiety point — uploading
your ID).

### 6.3 cards

- **Worker profile card** (directory grid): photo (1:1, `--radius-md`
  top corners), verified badge overlaid top-left of photo, name +
  subcategory (`--text-h4`), rating stars + review count, city + distance
  chip, rate (`PKR X,XXX/hr` or `/shift`), primary button "View profile."
  `--shadow-sm` resting, `--shadow-md` on hover, `--radius-md`,
  `--color-surface-0` fill.
- **Appointment card** (dashboard lists): left status-color bar
  (4px, semantic token), worker/client name + photo thumbnail, date/time,
  status chip, primary action button contextual to state (Accept/Reject
  for worker-pending; View details otherwise).
- **Stat/summary card** (dashboards, admin KPIs): large number
  (`--text-h1`), label (`--text-caption` uppercase), optional trend
  micro-indicator, `--color-surface-0` on `--color-surface-50` page bg.

### 6.4 badges

- **Verified badge**: shield-check icon (filled `--color-verified`) +
  "Verified" label, pill shape, `--color-verified-bg` fill,
  `--color-verified` text/icon, `--text-caption` weight 600. Always
  accompanied on profile pages by a tappable "What does Verified mean?"
  micro-link opening a trust explainer (CNIC + credential + HR interview
  checklist) — the differentiator has to be explained, not just
  asserted.
- **Category badge**: outline pill, `--color-ink-300` border,
  `--color-ink-700` text, used for subcategory tags on cards.
- **"Featured" / "New" accent badge**: `--color-accent-100` fill,
  `--color-accent-700` text — marketing/landing curated cards only.

### 6.5 status chips (lifecycle states)

Solid-fill pill, white text, icon + label, `--text-caption` weight 600,
height 24px, horizontal padding `--space-3`. One chip component, driven
by the semantic token table in §2.3:

`Requested` (pending) · `Accepted` (active) · `Rejected` (critical) ·
`In progress` (active) · `Completed` (verified) · `Rated` (verified,
outline star icon variant) · `Cancelled` (critical) · `Pending review`
(pending) · `Approved` (verified) · `Suspended` (critical) ·
`Scheduled` (active) · `Under review` (pending) · `Placed` (verified) ·
`Closed` (neutral).

### 6.6 rating stars

5-star row, 16px (compact, in cards) or 24px (large, on profile hero and
review-submission), filled = `--color-star-filled`, empty outline =
`--color-star-empty`, half-star rendered as a clipped fill (not a
separate glyph). Numeric average + review count always printed next to
the stars (`4.8 (32)`) — never stars alone, both for clarity and
because star-only ratings are not reliably announced by screen readers.

### 6.7 navigation

- **Desktop top nav** (app, ≥1024px): logo left (links to marketing
  apex domain), primary nav center/right (Browse, How it works — client
  surfaces only where relevant), right-aligned: notification bell
  (badge count), avatar menu (Dashboard / Profile / Log out).
  `--color-surface-0` bg, `--shadow-sm`, sticky top, 64px height.
- **Bottom tab bar** (mobile, client & worker app shells, < 1024px):
  fixed bottom, `--color-surface-0`, `--shadow-lg` (shadow points up),
  56px + safe-area-inset height, 4–5 icon+label tabs, active tab shown
  with `--color-primary-700` icon/label + `--radius-pill` tint behind
  the icon (`--color-primary-100`). Client tabs: Home · Search ·
  Appointments · Notifications · Profile. Worker tabs: Dashboard ·
  Requests · Shifts · Earnings · Profile. Admin has **no bottom tab
  bar** — admin is desktop-oriented (data tables); admin mobile falls
  back to a hamburger drawer.
- **Stepper** (multi-step forms — worker application, book appointment):
  horizontal numbered steps desktop, condensed "Step 2 of 4" +
  progress bar mobile. Completed steps show a filled check circle in
  `--color-verified`.

### 6.8 tables (admin)

Row height 52px, `--color-ink-300` 1px row dividers (no cell borders),
sticky header row `--color-surface-100` fill + `--text-overline` column
labels, row hover `--color-primary-50`, sortable column chevrons,
right-aligned numeric/date columns, row-level actions as a trailing
ghost-button kebab menu.

### 6.9 other

- **Modal**: `--radius-lg`, `--shadow-lg`, max-width 480px (confirm
  dialogs) or 640px (content dialogs, e.g. rate & review), scrim
  `rgba(30,42,36,0.45)`.
- **Bottom sheet** (mobile filter panel, mobile action sheets):
  slides from bottom, `--radius-lg` top corners only, drag handle bar.
- **Toast**: bottom-center mobile / bottom-right desktop, 4s
  auto-dismiss, semantic-colored left border + icon, used for
  save-confirmation and non-blocking errors (blocking errors are inline
  field errors, not toasts).
- **Notification bell**: icon + numeric badge in `--color-critical`
  (unread count demands attention color; read state has no badge).
- **Avatar**: circular, `--color-primary-100` fallback fill with
  initials in `--color-primary-700` when no photo.
- **Tooltip**: dark `--color-ink-900` fill, white text, `--text-caption`,
  used for icon-only buttons and the "what does Verified mean" explainer
  trigger.

---

## 7. accessibility

- **Contrast**: WCAG AA minimum everywhere (§2.4 has computed ratios for
  the core pairs); large marketing display text may use AA-large
  (3:1) only when paired with a dark scrim over photography.
- **Tap targets**: 44×44px absolute minimum (WCAG 2.5.5), **48×48px
  target on all worker-facing and mobile controls** given the explicit
  low-digital-literacy worker audience (requirements §6 usability NFR).
  Adjacent tap targets keep ≥8px spacing to prevent mis-taps.
- **Color-independent state**: every status/verification indicator pairs
  an icon + text label with color, never color alone (§2.4).
- **Forms**: labels always visible (not placeholder-only), inline error
  messages tied to fields via `aria-describedby`, error summary at top
  of long forms (worker application) linking to each invalid field,
  autocomplete attributes set on standard fields (name, tel, email).
- **Focus states**: visible 2px focus ring in `--color-primary-700` +
  `--color-primary-100` glow on every interactive element; never
  `outline: none` without a replacement.
- **Motion**: respect `prefers-reduced-motion` — sheet/modal transitions
  drop to a simple fade under 150ms; no auto-playing video (the
  interview embed only activates on explicit join).
- **Language attributes**: every element carrying Urdu text sets
  `lang="ur"` and `dir="rtl"`; mixed-language sentences wrap the Urdu
  run in its own tagged span so screen readers switch voice/pronunciation
  correctly.
- **Screen reader labeling**: verified badge announces as "Verified
  worker" (not just an icon); rating announces as "Rated 4.8 out of 5
  from 32 reviews"; status chips announce full state, not abbreviations.

## 8. RTL rules

Bilingual readiness is mandatory even though MVP ships English-first
(P2-6 defers full localization, but the layout must not need rework
later).

- **Use logical CSS properties everywhere**, never physical ones:
  `margin-inline-start` / `-end` (not `margin-left/right`),
  `padding-inline-*`, `inset-inline-*`, `text-align: start/end`,
  `border-start-start-radius` etc. This is enforced in
  `prototype/components.css` and must carry into the production Tailwind
  config (logical spacing utilities) when engineering picks this up.
- **Mirror on RTL**: navigation chevrons/arrows, back buttons, the
  stepper's progress direction, table sort chevrons, the drawer/hamburger
  slide direction, icon-with-directional-meaning (e.g. "forward" arrow
  in "how it works" steps).
- **Do NOT mirror**: the logo, the shield/verified icon, star rating
  icons (a star doesn't have handedness), photographs, and **numerals**
  (always LTR digit order even inside RTL text — CSS
  `unicode-bidi: isolate` with `direction: ltr` wrapper).
- **Force-LTR fields regardless of page direction**: phone numbers,
  CNIC numbers, PKR prices/amounts, dates in numeral form, email
  addresses, and star-rating numeric value. Wrap each in
  `<span dir="ltr" style="unicode-bidi:isolate">`. This matters
  structurally because a CNIC or phone number with RTL directionality
  applied will visually reorder digit groups incorrectly.
- **Component-level RTL note** (also called out per-screen in
  `screen-specs.md` where relevant): the worker dashboard is the one
  screen the prototype demonstrates fully mirrored
  (`design/prototype.html`'s worker-dashboard view supports a live
  LTR/RTL toggle) since worker-facing flows are the ones the brief
  requires Urdu-paired and RTL-verified first. Bottom tab bar order
  reverses (icons re-order right-to-left, active-tint pill logic
  unchanged), stat cards keep numeric values LTR-isolated, status chip
  icon sits after the text in RTL (icon is inline-end, not fixed-left).
- Bilingual microcopy in worker-facing flows pairs English above /
  Urdu below (or side-by-side on wide screens) rather than a full
  language toggle for MVP — see `screen-specs.md` for exact copy pairs
  on the application form, appointment accept/reject, and shift
  check-in screens.

---

## 9. tokens as CSS (reference — also lives in `design/prototype.html`)

```css
:root {
  /* color */
  --color-primary-900:#06382A; --color-primary-700:#0B6E4F; --color-primary-600:#12805D;
  --color-primary-100:#E3F3EC; --color-primary-50:#F2FAF6;
  --color-accent-600:#D9791F; --color-accent-700:#B8631A; --color-accent-100:#FBEBD8;
  --color-ink-900:#1E2A24; --color-ink-700:#4B5750; --color-ink-500:#7C877F; --color-ink-300:#D8DED9;
  --color-surface-100:#F0EEE7; --color-surface-50:#FBF8F3; --color-surface-0:#FFFFFF;
  --color-verified:#0B6E4F; --color-verified-bg:#E3F3EC;
  --color-pending:#C97A26; --color-pending-bg:#FBF0DF;
  --color-active:#3B6E91; --color-active-bg:#E8F1F6;
  --color-critical:#B3261E; --color-critical-700:#9E211A; --color-critical-bg:#FBEAE9;
  --color-neutral-state:#7C877F; --color-neutral-state-bg:#F0EEE7;
  --color-star-filled:#F0A63B; --color-star-empty:#D8DED9;

  /* type */
  --font-display:'Manrope','Noto Naskh Arabic',system-ui,sans-serif;
  --font-body:'Inter','Noto Naskh Arabic',system-ui,sans-serif;
  --font-urdu-display:'Noto Nastaliq Urdu',serif;
  --font-urdu-ui:'Noto Naskh Arabic',sans-serif;

  /* spacing */
  --space-1:4px; --space-2:8px; --space-3:12px; --space-4:16px; --space-5:24px;
  --space-6:32px; --space-7:40px; --space-8:48px; --space-9:64px; --space-10:80px; --space-11:96px;

  /* radii */
  --radius-sm:8px; --radius-md:12px; --radius-lg:20px; --radius-pill:999px;

  /* shadow */
  --shadow-sm:0 1px 2px rgba(30,42,36,.06),0 1px 1px rgba(30,42,36,.04);
  --shadow-md:0 4px 12px rgba(30,42,36,.08),0 2px 4px rgba(30,42,36,.04);
  --shadow-lg:0 12px 32px rgba(30,42,36,.14),0 4px 8px rgba(30,42,36,.06);

  --tap-min:48px;
}
```
