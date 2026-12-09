# Mehfooz Ghar — user flows

Mermaid flowcharts for the core journeys, cross-referenced against the
screens in `screen-specs.md` (screen IDs in brackets) and the sequence
diagrams already defined by the Architecture agent in
`docs/architecture/system-architecture.md` §6 (this document is the
UX/screen-level view of the same flows; the architecture doc is the
system/data view — they should tell the same story from two angles).

---

## 1. client journey — onboarding → booking → interview → shift → rating

```mermaid
flowchart TD
    A["MKT home [MKT-1]"] --> B{"Has account?"}
    B -- No --> C["APP client signup [APP-6]"]
    C --> D["OTP verification"]
    D --> E["APP client dashboard [APP-16]\n(empty state, first login)"]
    B -- Yes --> F["APP login [APP-5]"]
    F --> E

    E --> G["APP browse categories [APP-9]"]
    A -- "Find a Muhafiz CTA" --> G
    G --> H["APP subcategories [APP-10]"]
    H --> I["APP worker directory + filters [APP-11]"]
    I --> J["APP worker profile [APP-12]"]

    J --> K{"Interview first,\nor book directly?"}

    K -- "Request interview" --> L["APP interview scheduling [APP-17a]\npick worker's open slot"]
    L --> M["Worker accepts slot\n(worker dashboard, out of client's view)"]
    M --> N["APP interview lobby [APP-17b]\ndevice check + record-consent dialog"]
    N --> O["APP interview in-call [APP-17c]\nDaily.co embed"]
    O --> P["Post-call wrap-up card"]
    P --> Q["APP book appointment [APP-13]\nworker preselected"]

    K -- "Book directly" --> Q

    Q --> Q1["Step 1: patient/service details"]
    Q1 --> Q2["Step 2: date + time range"]
    Q2 --> Q3["Step 3: review + consent + submit"]
    Q3 --> R["Appointment submitted\nstatus = requested"]
    R --> S{"Worker response"}
    S -- Reject --> T["Client notified\nreturn to [APP-12] to pick another Muhafiz"]
    S -- Accept --> U["APP appointment detail [APP-18]\nstatus = accepted"]

    U --> V["Shift timeline updates live\n(on the way → arrived → checked out)"]
    V --> W["status = completed"]
    W --> X["Payment section appears\nworker marks paid → client confirms"]
    X --> Y{"Client disputes?"}
    Y -- No --> Z["Confirm payment"]
    Y -- Yes --> Y1["Dispute reason → admin queue [APP-27]"]
    Z --> AA["Rate prompt appears"]
    AA --> AB["APP rate & review modal [APP-19]"]
    AB --> AC["status = rated\nreview visible on [APP-12]"]
    AA -. "Skip for now" .-> AD["Prompt persists on\nappointment detail for later"]

    style A fill:#0B6E4F,color:#fff
    style E fill:#E3F3EC
    style AC fill:#E3F3EC
```

**Notes for build handoff.**
- The interview branch is optional and non-blocking — a client can book
  without ever interviewing (`K` branches both merge back into `Q`).
  This matches UC-07/UC-10 independence in `requirements.md`.
- `S` (accept/reject) and the shift-timeline updates (`V`) are
  Realtime-driven per `system-architecture.md` §5 — the client dashboard
  and appointment detail screens don't require a manual refresh.
- The dispute branch (`Y1`) hands off into the admin appointments queue
  [APP-27], which is where "Intervene" lives per `screen-specs.md`.

---

## 2. worker journey — application → verification → profile live → appointment accept → shift

```mermaid
flowchart TD
    A["MKT home [MKT-1]\n'Apply as a Muhafiz' CTA"] --> B["APP apply as Muhafiz [APP-8]\nmulti-step form"]
    B --> B1["Step 1: personal data"]
    B1 --> B2["Step 2: CNIC front/back +\nselfie + certificate uploads"]
    B2 --> B3["Step 3: categories & desired rate"]
    B3 --> B4["Step 4: review & submit"]
    B4 --> C["Application submitted\nstatus = pending_review\nNO account created"]
    C --> D["Confirmation email/SMS\nwith status-check link"]
    D --> E["APP application status [APP-23]\npending state"]

    E --> F["Admin/HR opens\nAPP application review [APP-25]"]
    F --> G["Record CNIC verification\n(manual e-Verisys)"]
    G --> H{"Healthcare category?"}
    H -- Yes --> H1["Record credential check\n(PNC / council registration)"]
    H -- No --> I
    H1 --> I["Schedule HR video interview\n(reuses interview flow APP-17,\nadmin + applicant)"]
    I --> J["Record interview outcome\nPass / Fail"]

    J --> K{"All checks passed?"}
    K -- No / any fails --> L["Reject + required reason"]
    L --> M["APP application status [APP-23]\nrejected state\ncalm, reason shown, no account"]

    K -- Yes --> N["Approve\n(approve-worker Edge Function)"]
    N --> O["Worker auth account created\ninvite email/SMS sent"]
    O --> P["Profile published\n(visible in [APP-11] directory)"]
    P --> Q["APP application status [APP-23]\napproved state → Set up password"]
    Q --> R["APP worker dashboard [APP-20]\nfirst login"]

    R --> S["Worker completes profile\nAPP profile editor [APP-21]\nbio, rates, availability, areas"]
    S --> T["Profile fully live and bookable"]

    T --> U["Client books appointment\n(see flow 1)"]
    U --> V["Appointment request appears\non [APP-20] worker dashboard"]
    V --> W{"Accept or reject?"}
    W -- Reject --> W1["Optional reason\nclient notified, worker stays available"]
    W -- Accept --> X["Confirm concrete time slot\nstatus = accepted"]

    X --> Y["Shift day: [APP-22]\nworker appointment detail"]
    Y --> Y1["Tap 'On my way'\n(GPS-stamped)"]
    Y1 --> Y2["Tap 'Arrived'\n(GPS-stamped)"]
    Y2 --> Y3["Tap 'Checked out'"]
    Y3 --> Z["status = completed"]
    Z --> Z1["Mark as paid\n(amount, method, optional proof)"]
    Z1 --> Z2["Awaiting client payment confirmation"]
    Z2 --> Z3["Rating appears on worker's\npublic profile once client rates"]

    style C fill:#FBF0DF
    style M fill:#FBEAE9
    style P fill:#E3F3EC
    style T fill:#E3F3EC
```

**Notes for build handoff.**
- No account exists between `C` and `N` — this is the requirements.md
  §3 correction from the original FYP report (applicants are **not**
  redirected to a logged-in home page on submission). [APP-23] is
  reachable without auth.
- The reject path (`L`→`M`) is a dead end for that application — there
  is no "reapply" screen in this brief's scope; a rejected applicant
  would need to submit a new application from `A`, which is acceptable
  for MVP (add a "not the right fit yet? you're welcome to reapply
  later" line in [APP-23]'s rejected copy — see screen-specs.md).
- `H`/`H1` shows the credential-check branch only firing for healthcare
  applicants, per feasibility §3's note that PNC/council registration
  matters more than CNIC for that family.

---

## 3. admin verification workflow

```mermaid
flowchart TD
    A["APP admin dashboard [APP-24]\nApplications queue count"] --> B["Open APP application review [APP-25]"]
    B --> C["View documents\n(signed URLs, ≤10min TTL)\nCNIC front/back, selfie, certificates"]

    C --> D["Record CNIC verification\nmethod: manual e-Verisys / SMS 8009\nresult: match / no match / inconclusive"]
    D --> E{"Category requires\ncredential check?\n(healthcare family)"}
    E -- Yes --> F["Record credential/PNC check\nresult + reference note"]
    E -- No --> G
    F --> G["Schedule HR interview\n(video, via interview room flow)"]
    G --> H["Conduct interview"]
    H --> I["Record interview outcome\nPass / Fail + notes"]

    I --> J["Approve button gate:\nchecklist re-evaluated live"]
    J --> K{"CNIC verified AND\n(credential check passed\nor not required) AND\ninterview passed?"}

    K -- "Missing / failed items" --> L["Approve stays disabled\ntooltip lists what's missing"]
    L --> M{"Admin decision"}
    M -- "Wait for more info" --> C
    M -- "Reject now" --> N["Reject dialog\nrequired reason textarea"]
    N --> O["status = rejected\nreason stored, insert-only audit row\napplicant sees [APP-23] rejected"]

    K -- "All passed" --> P["Approve enabled"]
    P --> Q["Admin taps Approve"]
    Q --> R["approve-worker Edge Function:\n1. assert checks passed\n2. create worker profile (published)\n3. create Supabase auth user (role=worker)\n4. audit_log entries\n5. notify applicant"]
    R --> S["status = approved"]
    S --> T["Applicant sees [APP-23] approved\n→ sets password → [APP-20] dashboard"]
    S --> U["Worker now appears in\n[APP-11] directory"]

    style O fill:#FBEAE9
    style S fill:#E3F3EC
    style U fill:#E3F3EC
```

**Notes for build handoff.**
- Every box under `D`, `F`, `I`, `N` writes an **insert-only** row
  (`verifications` table / `audit_log`) per ADR-06/ADR-08 — the diagram
  intentionally shows no "edit a check" path; a wrong entry gets a new
  corrective row, not a mutation, preserving the audit trail FR-3
  requires.
- The `Approve` gate (`J`/`K`) is deliberately shown as a **live
  re-evaluation**, not a one-time form submit — matches [APP-25]'s spec
  of a persistently-disabled button with a missing-items tooltip rather
  than a submit-then-error pattern.
- This flow is the human-in-the-loop version (ADR-08). When phase 2
  swaps in the Verisys API, only box `D` changes (button becomes "Run
  check" instead of "Record check") — the rest of the flow, and this
  diagram, is unchanged by design.

---

## cross-reference: which flow uses which screens

| flow | screens (screen-specs.md IDs) |
|---|---|
| 1. Client journey | MKT-1, APP-5, APP-6, APP-9, APP-10, APP-11, APP-12, APP-17a/b/c, APP-13, APP-16, APP-18, APP-19, APP-27 (dispute only) |
| 2. Worker journey | MKT-1, APP-8 (application form), APP-23, APP-25 (admin side), APP-20, APP-21, APP-22 |
| 3. Admin verification | APP-24, APP-25, APP-17 (interview reused), APP-23 (applicant-visible outcome) |

`screen-specs.md` is the authoritative screen ID list; this table exists
only to point at flow steps, not to redefine IDs.
