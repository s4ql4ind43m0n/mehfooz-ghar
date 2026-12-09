# Mehfooz Ghar — component state matrix

Companion to `design-system.md` (tokens) and `prototype.html` (reference
classes). This document exists so engineering can build every interactive
component **without guessing** what each state looks like: for every state
of every core interactive component, the exact token driving each visual
property is named. No raw hex appears here — only tokens from
`design-system.md` §9. Where a value is not a token (e.g. an opacity or a
transition duration), it is given literally and is binding.

Rules that apply to **every** component below:

- **Focus is never removed.** Every interactive element, in every enabled
  state, shows the focus ring when focused via keyboard: `2px solid
  --color-primary-700` outline + `3px --color-primary-100` glow
  (`box-shadow: 0 0 0 3px --color-primary-100`), `outline-offset: 2px`.
  This is listed once here and assumed in every matrix (the "focus" row is
  only repeated where the ring differs, e.g. danger controls).
- **Tap target ≥ 48×48px** on all worker-facing and mobile controls
  (invisible hit-slop where the visual height is smaller), ≥ 44×44px
  everywhere else (design-system §7).
- **Transitions**: `background .15s, box-shadow .15s, transform .05s` on
  buttons; `border-color .12s, box-shadow .12s` on inputs. Under
  `prefers-reduced-motion: reduce`, drop transform/scale animations; keep
  color changes instant.
- **State is never color-only.** Status/verification states always pair the
  color with an icon + text label (design-system §2.4).
- **Logical properties only** (`inset-inline-*`, `border-start-*`) so every
  state mirrors correctly in RTL (design-system §8).

---

## 1. Button

Applies to `.btn` and all variants. Base geometry (all states): `--radius-md`,
`--text-body` weight 600, min-width 88px, horizontal padding `--space-5`,
heights sm 36 / md 44 / lg 52px (visual) with ≥48px tap target.

### 1.1 Primary (`.btn-primary`)

| state | fill | text | border | shadow | other |
|---|---|---|---|---|---|
| default | `--color-primary-700` | `--color-surface-0` (#fff) | none | none | — |
| hover | `--color-primary-600` | `--color-surface-0` | none | `--shadow-sm` | cursor pointer |
| pressed / active | `--color-primary-600` | `--color-surface-0` | none | none | `transform: translateY(1px)` |
| focus-visible | `--color-primary-700` | `--color-surface-0` | none | focus ring (see rules) | — |
| disabled | `--color-ink-300` | `--color-ink-500` | none | none | `cursor: not-allowed`; no hover response |
| loading | `--color-primary-700` | `--color-surface-0` @ 0 opacity (label hidden) | none | none | centered spinner in #fff; `aria-busy="true"`; width frozen to pre-click width; `pointer-events:none` |

### 1.2 Secondary / accent (`.btn-accent`)

| state | fill | text |
|---|---|---|
| default | `--color-accent-600` | #fff |
| hover | `--color-accent-700` | #fff |
| pressed | `--color-accent-700` | #fff + `translateY(1px)` |
| disabled | `--color-ink-300` | `--color-ink-500` |
| loading | `--color-accent-600`, label hidden, #fff spinner | — |

### 1.3 Outline (`.btn-outline`)

| state | fill | text | border |
|---|---|---|---|
| default | transparent | `--color-primary-700` | `1.5px --color-primary-700` |
| hover | `--color-primary-50` | `--color-primary-700` | `1.5px --color-primary-700` |
| pressed | `--color-primary-100` | `--color-primary-700` | `1.5px --color-primary-600` |
| disabled | transparent | `--color-ink-500` | `1.5px --color-ink-300` |
| loading | transparent, label hidden, `--color-primary-700` spinner | — | `1.5px --color-primary-700` |

### 1.4 Ghost (`.btn-ghost`)

| state | fill | text |
|---|---|---|
| default | transparent | `--color-ink-700` |
| hover | `--color-primary-50` | `--color-ink-900` |
| pressed | `--color-primary-100` | `--color-ink-900` |
| disabled | transparent | `--color-ink-300` |

### 1.5 Danger (`.btn-danger`) & danger-outline (`.btn-danger-outline`)

| state | danger fill / text | danger-outline fill / text / border |
|---|---|---|
| default | `--color-critical` / #fff | transparent / `--color-critical` / `1.5px --color-critical` |
| hover | `--color-critical-700` / #fff | `--color-critical-bg` / `--color-critical` / `1.5px --color-critical` |
| pressed | `--color-critical-700` / #fff + `translateY(1px)` | `--color-critical-bg` / `--color-critical` |
| disabled | `--color-ink-300` / `--color-ink-500` | transparent / `--color-ink-500` / `1.5px --color-ink-300` |
| focus-visible | focus ring uses `--color-critical` outline + `--color-critical-bg` glow (not the green ring — the focus color follows the control's intent so a destructive action never reads as "safe/primary") | same |

> **Note for engineering:** `--color-critical-700` (`#9E211A`, the pressed/hover
> shade of `--color-critical`) now lives in `design-system.md` §2.3 and §9 — use
> the token directly, no `filter` fallback needed.

### 1.6 Bilingual stacked button (`.btn-stack`, worker-facing)

Same per-variant colors as above. Additional: primary label = `--text-body`
weight 600; caption (`.cap`) = 11px `--font-urdu-ui` weight 600, opacity .9,
`margin-top:1px`. In RTL/`ur` mode the Urdu run becomes the primary label
(`--font-urdu-ui`, full size) and the English becomes the caption — the
color states above are unchanged by direction.

---

## 2. Text input / select / textarea

Applies to `.field input`, `.field select`, `.field textarea`. Base: 44px min
height (48px mobile), `--radius-sm`, fill `--color-surface-0`, text
`--color-ink-900`, `--text-body`. Label is **always** rendered above the
field (never placeholder-as-label).

| state | border | fill | label | helper / message | icon |
|---|---|---|---|---|---|
| default | `1.5px --color-ink-300` | `--color-surface-0` | `--color-ink-900` weight 600 | `--color-ink-500` (`.hint`) | — |
| hover (pointer) | `1.5px --color-ink-500` | `--color-surface-0` | unchanged | unchanged | — |
| focus | `1.5px --color-primary-700` | `--color-surface-0` | unchanged | unchanged | `box-shadow: 0 0 0 3px --color-primary-100` |
| filled (valid) | `1.5px --color-ink-300` | `--color-surface-0` | unchanged | optional success `--color-verified` | optional check `--color-verified` inline-end |
| error | `1.5px --color-critical` | `--color-surface-0` | `--color-ink-900` | message text `--color-critical`, `--text-caption`, tied via `aria-describedby` | alert dot `--color-critical` inline-end |
| error + focus | `1.5px --color-critical` | `--color-surface-0` | — | — | `box-shadow: 0 0 0 3px --color-critical-bg` |
| disabled | `1.5px --color-ink-300` | `--color-surface-100` | `--color-ink-500` | `--color-ink-500` | `cursor:not-allowed`; not focusable |
| read-only | `1.5px --color-ink-300` | `--color-surface-50` | `--color-ink-900` | — | no focus ring, text selectable |

Placeholder text: `--color-ink-500`. Required marker: asterisk in
`--color-accent-600` (never red — red is error-only). CNIC / phone / PKR /
date-numeral / email inputs additionally carry `dir="ltr"; unicode-bidi:
isolate` in every state, regardless of page direction (design-system §8).

---

## 3. Status chip (`.chip`) — lifecycle states

One component, driven by the semantic token table (design-system §2.3).
Solid-fill pill, **white text**, icon + label, `--text-caption` weight 700,
height 24px, padding-inline `--space-3`. Icon stroke `#fff`, 12px. In RTL the
icon sits at the text's **inline-end** (design-system §8). These are display
states (one per lifecycle value), not interaction states — a chip is not
itself clickable; the row/card carrying it is.

| chip / class | maps to enum value(s) | fill token | icon |
|---|---|---|---|
| Requested (`.chip-pending`) | `appointment.requested`, `interview.requested`, `permanent_request.submitted` | `--color-pending` | clock |
| Under review / Pending review (`.chip-pending`) | `application_status.pending_review` / `in_review`, `permanent_request.under_review` | `--color-pending` | clock |
| Accepted / Scheduled / In progress (`.chip-active`) | `appointment.accepted` / `in_progress`, `interview.scheduled` / `in_progress` | `--color-active` | check-circle / video / map-pin (contextual) |
| Candidates proposed (`.chip-active`) | `permanent_request.candidates_proposed` | `--color-active` | users |
| Completed / Approved / Placed / Rated / Confirmed (`.chip-verified`) | `appointment.completed` / `rated`, `application_status.approved`, `permanent_request.placed`, `payment.confirmed` | `--color-verified` | shield-check / check-circle |
| Rejected / Cancelled / Suspended / Disputed / Overdue (`.chip-critical`) | `appointment.rejected` / `cancelled`, `application_status.rejected`, `worker_profile.suspended` / `terminated`, `payment.disputed` | `--color-critical` | shield-x / x-circle |
| Closed / Draft / Hidden / Not-recorded (`.chip-neutral`) | `permanent_request.closed`, `special_job.closed`, `review.hidden`, unpublished | `--color-neutral-state` | dot |

Compact-on-tint alternative (where a solid chip is too heavy, e.g. dense
tables): tint background = the state's `*-bg` token, label = `--color-ink-900`
(never the state color as small text — fails AA per §2.4), colored dot/icon =
the state color. Both variants are AA-verified in §2.4.

---

## 4. File upload field (`.dropzone`) — CNIC / selfie / certificates

Dashed drop zone, `--radius-md`. Every state shows the shield-lock trust
microcopy ("Stored securely, reviewed only by our verification team") beneath.

| state | border | fill | icon | body text | actions |
|---|---|---|---|---|---|
| empty | `1.5px dashed --color-ink-300` | `--color-surface-50` | upload / user (selfie) `--color-primary-700` | "Tap to upload / capture" `--color-ink-500` | click-to-pick / camera-capture |
| hover / drag-over | `1.5px dashed --color-primary-700` | `--color-primary-50` | `--color-primary-700` | unchanged | — |
| uploading | `1.5px dashed --color-primary-700` | `--color-primary-50` | spinner `--color-primary-700` | filename + `--color-ink-700` | determinate progress bar in `--color-primary-700`; per-file % |
| done | `1.5px solid --color-ink-300` | `--color-surface-0` | file-type icon or image thumbnail | filename + size `--color-ink-700`, check `--color-verified` | `Replace` ghost, `Remove` ghost |
| error | `1.5px dashed --color-critical` | `--color-critical-bg` | alert `--color-critical` | "Upload failed — tap to retry" `--color-critical`, `--text-caption` | `Retry` (per-file; does not block other fields) |
| disabled | `1.5px dashed --color-ink-300` | `--color-surface-100` | `--color-ink-300` | `--color-ink-500` | none |

Multi-file (certificates): each file is its own row cycling through
uploading → done/error independently; one field-level error never blocks the
others (matches `application_documents` being one row per file in the schema).

---

## 5. Cross-component notes

- **Loading spinner**: 2px stroke ring, 0.6s linear rotation, colored to match
  the button's text color (white on solid variants, `--color-primary-700` on
  outline/ghost). Under reduced-motion, replace spin with an opacity pulse.
- **Toast** (save confirmation / non-blocking error): `--color-surface-0`
  fill, `--shadow-lg`, left border 4px in the semantic state token, icon in
  the same token, `--color-ink-900` text, 4s auto-dismiss. States: success
  (`--color-verified`), info (`--color-active`), error (`--color-critical`).
- **Checkbox / radio**: `accent-color: --color-primary-700`; 20px box; error
  state (e.g. required consent unchecked on submit) shows the label in
  `--color-ink-900` with a `--color-critical` helper line below, box border
  `--color-critical`.
- **Star input** (rate & review): empty `fill: --color-star-empty`; hovered/
  selected up to N `fill: --color-star-filled`; submit disabled until N≥1.
  Keyboard: arrow keys change value, announced as "N of 5".
