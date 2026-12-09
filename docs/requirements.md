# mehfooz ghar — requirements (distilled and corrected)

A de-duplicated restatement of the 2023 FYP report's requirements
(the 2023 FYP report; not included, see `docs/ORIGINAL_PROJECT.md`), updated with the feasibility
corrections in `docs/feasibility-analysis.md`. Where this document conflicts
with the original report, **this document wins** (corrections are marked
"changed from report").

## 1. product definition

Mehfooz Ghar is a two-sided, admin-vetted marketplace for Pakistan connecting
clients with verified workers ("Muhafiz") in two service families:

- **home-based healthcare**: ICU nurse, staff nurse, nursing attendant,
  nursing aid, ICU technician, physiotherapist, speech therapist, midwife,
  pediatric nurse, caregiver, babysitter/nanny
- **non-medical home/office staff**: housekeeper, house-maid, office
  assistant, governess, mother's helper

Hiring modes: **temporary/hourly appointment booking** and **permanent-staff
placement**, plus a **special-job application** channel. Launch scope:
Lahore first, then Karachi and Islamabad/Rawalpindi (changed from report:
report launched all urban Pakistan at once; MVP is single-city).

## 2. actors

| actor | description |
|---|---|
| client | Patient/family member or non-medical hirer. Registers self-service, browses, interviews, books, rates, pays. |
| worker (muhafiz) | Applies via application form; account created only after admin/HR approval. Manages profile, rates, availability; accepts/rejects appointments; runs shifts. |
| admin | Reviews applications, records CNIC/credential verification, creates/updates/suspends worker accounts, manages appointments/requests queues, oversees content. |
| hr / manager | Interviews applicants (video), validates competency, approves/rejects. (May share a role/permission set with admin in MVP.) |
| owner | Business oversight; read-only analytics in MVP. |
| payment provider | External: cash/bank transfer recording in MVP; JazzCash/Easypaisa/aggregator gateway in phase 2 (changed from report: "bank" actor replaced by concrete rails). |
| video service | External: Daily.co embedded rooms (changed from report: replaces the nonexistent "Google Meet API"). |
| nadra | External verification authority; manual e-Verisys check by admin in MVP, Verisys API in phase 2. |

## 3. use cases (the report's 11, corrected and extended)

UC-01 apply as a muhafiz — applicant submits application form (personal
data, CNIC images, credentials/certificates, desired categories, expected
rate). Postcondition: application in "pending review"; **no account yet**
(changed from report, which redirected applicants to a logged-in home page).

UC-02 register as a client — self-service signup (name, email/phone,
password, city). Email/SMS OTP verification. Immediate account.

UC-03 login — email/phone + password for all roles; role-based redirect to
client dashboard, worker dashboard, or admin panel.

UC-04 browse categories — public. Two top-level families (Healthcare,
Home & Office Staff) with subcategories per §1 (changed from report's
"Medical / Caretakers / Other staff" triple, which was inconsistent across
chapters).

UC-05 browse subcategories / view workers — public list of approved worker
profiles in a subcategory: photo, name, verified badge, rating, experience,
city, rate.

UC-06 search and filter workers — by subcategory, city/area, gender, rate
range, experience, rating, availability.

UC-07 book an appointment (temporary/hourly) — logged-in client picks
worker, enters patient/service details (patient name, age, gender, address,
notes), requested date + time range. Worker accepts (choosing the concrete
slot) or rejects. Client and worker both notified at every state change.

UC-08 request a permanent staff member — form (client + patient details,
category, preferred worker optional, salary range, start date) → admin
queue → admin proposes candidate(s) → interview → placement.

UC-09 fill the special-job form — applicant or client submits a
special/custom job request (the report conflated both directions; keep it
as: **client posts a special requirement; workers/admin respond**) → admin
queue.

UC-10 online interview (video call) — client requests an interview with a
worker (standalone, or attached to a permanent-staff request). Worker
accepts a slot. System creates a Daily.co room bound to the interview
record; both join from inside the app at the scheduled time. Optional
recording only with in-call consent from both parties (changed from report:
admin no longer manually generates and pastes meet links; system creates the
room automatically).

UC-11 rate and review — after a completed appointment/shift, client rates
the worker (1–5) with text feedback; aggregate shown on profile. Workers can
flag abusive reviews to admin.

Added (implied by the report's user manual / test cases, made explicit):

UC-12 admin reviews worker application — view application + documents,
record CNIC verification (method, result, note), record HR interview
outcome, approve (creates worker account, sends credentials/invite) or
reject (with reason).

UC-13 worker manages profile and availability — edit bio, photo, rate
(per-hour/per-shift), service areas, availability windows.

UC-14 shift check-in/check-out — worker marks "on my way", "arrived"
(GPS-stamped), "checked out"; client sees status timeline. (MVP replacement
for live route tracking.)

UC-15 record payment — after a completed booking, worker marks
paid (cash/transfer), client confirms; admin sees commission ledger.

## 4. functional requirements

FR-1 role-based authentication (client, worker, admin/HR, owner) with
email/phone + password and OTP verification.
FR-2 worker application intake with file uploads (CNIC front/back, selfie,
certificates, references); applications persist independently of accounts.
FR-3 admin verification workflow with immutable audit trail (who verified
what, when, by which method).
FR-4 public category/subcategory directory and worker profile pages
(SEO-indexable).
FR-5 search + filters per UC-06.
FR-6 appointment lifecycle: requested → accepted/rejected → in-progress
(check-in) → completed → rated; every transition notifies both parties.
FR-7 permanent-staff request lifecycle: submitted → under review →
candidates proposed → interview(s) → placed / closed.
FR-8 special-job request lifecycle: submitted → triaged → matched / closed.
FR-9 in-app scheduled video interviews via embedded provider (Daily.co
Prebuilt); room links stored on the interview record; join gated to the
two participants + admin.
FR-10 ratings/reviews with moderation (admin can hide abusive content).
FR-11 notifications: in-app + email; SMS for booking confirmations and OTP.
FR-12 payment recording (amount, method: cash / bank transfer / wallet
reference, status) and admin commission ledger. Gateway checkout is phase 2.
FR-13 shift status timeline with GPS-stamped check-in/out (worker's browser
geolocation; no background tracking in MVP).
FR-14 admin CRUD over workers, categories, subcategories; suspend/terminate
worker accounts with reason.
FR-15 client and worker dashboards summarizing appointments, requests,
interviews, ratings, payments.

## 5. phase-2 requirements (explicitly deferred)

P2-1 live surveillance + session recording of shifts — **opt-in per booking;
requires recorded consent from worker, client, and patient/household
representative before each session; visible recording indicator; retention
limit (recommend 30 days) and deletion on request** (changed from report:
was a headline MVP feature; deferred for cost, consent, PECA/privacy risk).
P2-2 live route tracking on a map (worker mobile app, background location).
P2-3 payment gateway (Safepay/PayFast aggregator, or direct JazzCash +
Easypaisa), prepaid bookings, automatic commission split, worker payouts.
P2-4 NADRA Verisys API integration (post Nishan-portal onboarding) and
e-Sahulat biometric verification for healthcare workers.
P2-5 "most suitable Muhafiz" recommendations (MVP: filters + sort only).
P2-6 native mobile apps; full Urdu localization (MVP: responsive web,
English-first with RTL-ready design).
P2-7 online-status / activity indicators for workers.
P2-8 recurring / "repeat weekly" appointment bookings — a client schedules a
standing series (e.g. a caregiver every weekday) as a linked set of
appointment rows under one parent series, with per-occurrence accept/reject
and cancellation. **Confirmed CUT from MVP** (2026-07-19, Analyst): the MVP
booking flow is single-occurrence only; Design has removed the "repeat"
toggle from the spec and System-Design added no schema for it. Deferred, not
dropped — recurring demand is real for elder-care/domestic staffing and is a
retention lever, but it needs a series/occurrence data model and a
cancellation-scope UX that are not worth MVP complexity before the pilot
proves single bookings convert. Phase-2 seam: a nullable
`appointments.series_id` (self-referential parent) is the minimal additive
shape — reserve it in schema notes only if cheap, otherwise add in phase 2.

## 6. quality attributes and non-functional requirements

- **security/privacy**: patient data treated as sensitive — encrypted at
  rest, row-level access control (a client sees only their own bookings; a
  worker only theirs), signed URLs for documents, no patient data in URLs
  or logs. Consent checkboxes at collection points. Data deletion on
  request. Build to Pakistan's draft Personal Data Protection Act standard;
  PECA-aware recording consent (see feasibility §4).
- **trust/auditability**: every verification and account action logged
  immutably.
- **performance**: directory and profile pages < 2s on 3G-class mobile
  connections (image optimization, pagination); realtime not required
  except notifications and interview join.
- **availability**: 99.5% target for MVP (managed hosting; no self-run
  servers — changed from report's own-hardware framing).
- **usability**: mobile-first responsive web; usable by low-digital-literacy
  workers (large tap targets, plain language, Urdu labels for key worker
  flows); WCAG AA contrast.
- **extensibility**: schema and services must accommodate phase-2 items
  without rework (e.g., `verifications` table supports manual and API
  methods; `payments` supports gateway references).
- **compatibility**: evergreen mobile + desktop browsers; no plugin/Java
  dependencies (changed from report's Java-applet-era literature).
- **assumption**: users have internet; workers have Android phones with
  cameras (for interviews and check-in), consistent with the report.

## 7. ui surface (input to the design agent)

Screens from the report's list, corrected/extended: home; login; client
signup; worker application (apply as Muhafiz); browse categories; browse
subcategories; worker directory with search/filter; worker profile (public);
book appointment; request permanent staff; special-job form; online
interview (lobby + in-call); client dashboard; worker dashboard; admin
dashboard (applications, verifications, appointments, requests, workers,
reviews, payments); ratings/feedback flow; shift status timeline;
notifications; static content pages (about, how it works, trust & safety,
pricing, contact). Full specs: the July 2026 planning brief (not included).
