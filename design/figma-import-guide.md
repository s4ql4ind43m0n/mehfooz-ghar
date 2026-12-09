# Mehfooz Ghar — Figma import guide

The Design Agent cannot log into Figma, so this repository ships
Figma-importable source material instead of a `.fig` file:
`design/design-system.md` (tokens + component inventory),
`design/screen-specs.md` (per-screen specs), and `design/prototype.html`
(a single self-contained, semantically-marked HTML file implementing the
tokens and a working click-through of the core flows). This guide is the
concrete, step-by-step path from those three files to a real Figma
project a designer can keep working in.

Total build time estimate for a designer following this guide: **half a
day** for the design-system page + component set, **1–2 days** for the
full 28-screen frame set (faster if only a subset is needed first).

---

## 1. recommended plugin: html.to.design

**Plugin**: [html.to.design](https://www.figma.com/community/plugin/1159123024924461424)
(by divRIOTS). It imports live HTML/CSS — including a local file opened
in a browser tab — into real, editable Figma layers (auto layout frames,
text nodes, fills), which is a dramatically better starting point than
pasting a static screenshot.

**Why this plugin specifically**: `prototype.html` is built with plain
CSS Grid/Flexbox and CSS custom properties (no framework, no JS
frameworks, no canvas rendering) — exactly the input html.to.design
handles best. Its "Import from URL" mode also works directly against a
`file://` path if the plugin is given a locally-served version (see
step 2), so no deployment is required first.

**Alternative if html.to.design is unavailable**: Figma's own
"paste as image" is a fallback of last resort — it produces flat,
non-editable frames, so only use it for reference/redlining, not as the
actual design file. `builder.io`'s Figma plugin is a second alternative
with similar HTML-to-layers capability if html.to.design access lapses.

### 1.1 serving the file for import

`prototype.html` opens fine directly from the filesystem (`file://...`)
in a browser for click-through review, but html.to.design's import
generally works most reliably against an `http://` URL. Two options:

```bash
# from the design/ directory
cd design
python3 -m http.server 8080
# then in the plugin, import from http://localhost:8080/prototype.html
```

or drag `design/prototype.html` into a new browser tab and use the
plugin's "capture current tab" mode if it supports local files directly
in your plugin version.

### 1.2 import scope

Because `prototype.html` uses JS to show/hide `.screen` sections (only
one has `class="active"` at a time), html.to.design will only capture
the **currently active screen** per import pass. Import screens one at a
time:

1. Open `prototype.html` in a browser tab (via the local server above).
2. Open the browser devtools console and run `goTo('screen-id')` for the
   screen you want (see the `id` list in `prototype.html`'s `<select
   id="jump">` — the same 15 screens documented in that file's comments,
   spanning marketing home through admin approval).
3. Run the html.to.design plugin capture against that tab state.
4. Repeat per screen. This is mechanical but avoids missing content
   hidden by the `.screen{display:none}` rule.

For the **screens that exist only in `screen-specs.md`** (not built out
in the smaller click-through prototype — e.g. the admin workers table,
reviews moderation, interview lobby/in-call, forgot password, static
marketing pages beyond home) there is no HTML to import: build those
frames by hand in Figma directly from their `screen-specs.md` entry,
reusing the component set established in step 3. This is intentional —
the prototype covers the minimum wired demo path; the full 28-screen
spec is the authoritative build target either way.

---

## 2. figma file structure

Create one Figma **project** ("Mehfooz Ghar") containing **one file**
with these **pages** (Figma's left-sidebar page list, not artboards):

```
📄 Design System        ← tokens, type scale, color styles, icon set, component library
📄 Marketing             ← MKT-1 through MKT-4 (home, how-it-works, trust & safety, pricing/about/contact)
📄 App – Public           ← APP-5 through APP-12 (login, signup, apply as Muhafiz, browse, directory, profile)
📄 App – Client           ← APP-13 through APP-19 (booking, requests, dashboard, interviews, ratings)
📄 App – Worker           ← APP-20 through APP-22 (worker dashboard, profile editor, appointment detail) + worker-application-status (APP-23)
📄 App – Admin            ← APP-24 through APP-28 (admin dashboard, review, workers table, queues, moderation/ledger)
📄 Flows                  ← the three Mermaid diagrams from user-flows.md, redrawn as FigJam-style flow diagrams or linked prototype connections
```

This matches the brief's requested split (Design System / Marketing /
App-Client / App-Worker / App-Admin) with one addition — **App – Public**
— because login, signup, the worker application form, and the public
browse/directory/profile screens are shared entry points that don't
belong to the client or worker "logged-in" page groups; splitting them
out keeps those two pages from being cluttered with pre-auth screens.

### 2.1 within each page

Lay out frames left-to-right in the **same order as `screen-specs.md`**,
grouped into horizontal "swimlanes" by flow (mirrors `user-flows.md`):
e.g. on **App – Client**, one row for the booking flow
(profile → book appointment → confirmation → dashboard → appointment
detail → rate & review), a second row for interviews
(scheduling → lobby → in-call), a third for permanent/special-job
requests. Name every frame `[screen-id] Screen name` exactly matching
`screen-specs.md`'s heading (e.g. `APP-12 Worker public profile
detail`) so the frame list stays traceable back to the spec document —
this is the single most useful discipline for keeping engineering
handoff sane later.

Each screen gets **two frames side by side**: `[id] Screen name —
Mobile` (390×844, the iPhone 12/13 base frame size — close enough to the
428px phone-shell width used in `prototype.html`) and `[id] Screen name —
Desktop` (1440×auto) where `screen-specs.md` specifies a desktop
layout delta. Screens marked "same, centered card" in the spec (login,
forgot password) only need one frame.

---

## 3. converting design-system.md into Figma styles/variables

Use **Figma Variables** (not just styles) for the color tokens so light/
future-dark-theme swapping and the semantic-state tokens stay
programmatic, matching how they're implemented as CSS custom properties
in `prototype.html`.

### 3.1 color variables

Create a variable collection named **`color`** with modes `Light` (the
only mode needed now — dark is out of scope per design-system.md §2.5,
but leaving the mode structure in place costs nothing and matches the
token architecture note there). Add one variable per token in
`design-system.md` §9, using the **exact same names** (dot-notation,
Figma's convention) so a developer reading both documents recognizes the
mapping immediately:

| Figma variable name | value | | Figma variable name | value |
|---|---|---|---|---|
| `color/primary/900` | `#06382A` | | `color/ink/900` | `#1E2A24` |
| `color/primary/700` | `#0B6E4F` | | `color/ink/700` | `#4B5750` |
| `color/primary/600` | `#12805D` | | `color/ink/500` | `#7C877F` |
| `color/primary/100` | `#E3F3EC` | | `color/ink/300` | `#D8DED9` |
| `color/primary/50` | `#F2FAF6` | | `color/surface/100` | `#F0EEE7` |
| `color/accent/600` | `#D9791F` | | `color/surface/50` | `#FBF8F3` |
| `color/accent/700` | `#B8631A` | | `color/surface/0` | `#FFFFFF` |
| `color/accent/100` | `#FBEBD8` | | `color/star/filled` | `#F0A63B` |
| `color/verified` | `#0B6E4F` | | `color/star/empty` | `#D8DED9` |
| `color/verified-bg` | `#E3F3EC` | | `color/pending` | `#C97A26` |
| `color/pending-bg` | `#FBF0DF` | | `color/active` | `#3B6E91` |
| `color/active-bg` | `#E8F1F6` | | `color/critical` | `#B3261E` |
| `color/critical-bg` | `#FBEAE9` | | `color/neutral-state` | `#7C877F` |
| `color/critical-700` | `#9E211A` | | `color/neutral-state-bg` | `#F0EEE7` |

Apply variables to fills/strokes/text — never hardcode a hex value on a
layer once its variable exists, or the design system drifts from
`design-system.md` silently.

### 3.2 typography styles

Figma **Text Styles** (styles, not variables — Figma variable support
for full type-style bundles is still limited at time of writing):
create one style per row in `design-system.md` §3.2's type scale table,
named `Display`, `H1`, `H2`, `H3`, `H4`, `Body LG`, `Body`, `Caption`,
`Overline`, each set to the documented size/line-height/weight. Font
families: install **Manrope** and **Inter** (both free on Google Fonts,
available directly in Figma's font picker — no manual upload needed) for
the English styles; install **Noto Nastaliq Urdu** and **Noto Naskh
Arabic** the same way for the two Urdu-pair styles called out in
`design-system.md` §3.1. Figma renders Nastaliq's diagonal stacking
correctly but be aware auto-layout row height calculations can clip it —
manually set generous line-height (≥1.8, per the design-system note) on
any frame using the Nastaliq style.

### 3.3 spacing, radius, elevation as variables

Add a second variable collection, **`spacing`**, with number-type
variables `space/1` through `space/11` matching §4.1's px values, and
apply them to auto-layout gap/padding properties (Figma auto layout
supports variable-bound spacing directly). Add **`radius/sm|md|lg|pill`**
as number variables bound to corner-radius. Elevation (`shadow-sm/md/lg`)
isn't a Figma variable type — recreate the three shadow values from
§4.4 as three Effect Styles named `Shadow / SM`, `Shadow / MD`,
`Shadow / Lg`, using the same rgba values (Figma shadow color accepts
rgba directly).

### 3.4 component set

Build these as **Figma components** (with variants where the design
system defines variants) on the Design System page, mirroring
`design-system.md` §6 one-to-one:

- `Button` — variants: `variant=primary/accent/outline/ghost/danger` ×
  `size=sm/md/lg` × `state=default/hover/disabled`.
- `Input` — variants: `state=default/focus/error`, plus a `File Upload`
  variant matching the dropzone pattern (§6.2).
- `Card / Worker Profile`, `Card / Appointment`, `Card / Stat` — three
  separate components (they diverge enough in content structure that one
  variant set would be awkward).
- `Badge` — variants `type=verified/category/accent`.
- `Status Chip` — variants for all 14 lifecycle states listed in §6.5,
  each pre-bound to its semantic color variable (not hardcoded) so a
  future added state is a one-line addition.
- `Star Rating` — variants `size=compact/large`, built from 5 nested
  star instances so partial/half-fill can be swapped per-instance.
- `Nav / Top Bar (Marketing)`, `Nav / Top Bar (App)`, `Nav / Bottom Tabs`,
  `Nav / Admin Sidebar` — four separate nav components (they're
  structurally different, not variants of one).
- `Stepper`, `Modal`, `Bottom Sheet`, `Toast`, `Notification Bell`,
  `Avatar`, `Tooltip`, `Data Table Row` — one component each per §6.7–6.9.

Every screen frame in the Marketing/App-* pages should be built by
**instancing these components**, not by redrawing shapes — this is what
makes the Figma file actually maintainable and is the entire point of
doing this conversion pass rather than just importing flat screenshots.

---

## 4. mapping screen-specs.md to frames — practical notes

- Use `screen-specs.md`'s **"Components"** line per screen as your
  literal build checklist for that frame — it names every component
  instance the frame needs.
- Use the **"States"** line to decide whether a screen needs multiple
  frame variants (e.g. `APP-11 Worker directory` needs four frames:
  Loading, Empty, Error, Populated — don't skip the non-happy-path
  states, they're specced for a reason and matter for engineering
  handoff).
- Wire Figma's **prototype connections** (not just static frames)
  between screens using the **"Primary actions"** line per screen — this
  reproduces `prototype.html`'s `data-goto` links as real Figma
  click-through prototyping, and lets a reviewer test the flow inside
  Figma the same way they can in the HTML file.
- For the three flows in `user-flows.md`, either (a) recreate the
  Mermaid diagrams as FigJam boards linked from the Figma file, or
  (b) skip redrawing them and instead chain the actual screen frames
  together with prototype connections in the exact sequence the
  diagrams show — option (b) is more useful for engineering handoff
  since it's testable, not just illustrative.

---

## 5. known limitations

- **html.to.design will not import the JS-driven interactivity** (the
  admin approve-gating logic, the show/hide screen switching) — only the
  static visual state of whatever screen was active at capture time.
  Re-wire all interactivity as native Figma prototype connections/
  variants; do not expect the plugin to preserve `<script>` behavior.
- **Inline SVG icons** (the `<symbol>`/`<use>` sprite at the top of
  `prototype.html`) may import as flattened vector paths rather than
  Figma components. After import, manually rebuild the icon set as a
  proper Figma component set (one component per icon in §5's inventory)
  and swap every imported icon instance to reference it — this is worth
  the manual pass since icons get reused constantly.
- **CSS Grid layouts** (the KPI grid, directory grid, filter panel)
  usually import as either Figma Auto Layout or absolutely-positioned
  frames depending on plugin version — verify each grid frame actually
  uses Auto Layout with wrap after import, since that's what keeps the
  frame responsive/editable rather than a frozen snapshot.
- **Google Fonts `@import`** in `prototype.html`'s `<style>` block is
  the one external reference permitted by the design brief; Figma needs
  the fonts installed locally/via the Figma font picker separately (§3.2)
  — the plugin import will not auto-install missing fonts.
- **The phone-shell wrapper** (`.phone-shell` in `prototype.html`) is a
  presentation convenience for reviewing the HTML prototype in a desktop
  browser (frames the app screens like a device mock). Don't import it
  as a literal nested frame in Figma — build each app screen at the
  actual mobile frame size (390×844) directly; the "shell" was only
  there to make `prototype.html` reviewable without a real device.
- This guide and the underlying `.md`/`.html` files are the actual
  source of truth until the Figma file exists. If anything in a future
  Figma file contradicts `design-system.md` or `screen-specs.md`, treat
  that as a bug to reconcile (in whichever direction the team decides),
  not as an implicit spec update.
