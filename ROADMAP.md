# Roadmap

Scope comes from the 2023 FYP report ([alignment map](docs/FYP_ALIGNMENT.md)); phasing from [docs/product/roadmap.md](docs/product/roadmap.md). Items marked *(beyond FYP)* are optional extensions.

## Phase 1: MVP, Lahore
| Slice | Status |
| --- | --- |
| Database schema, RLS, seed, tests | **Done** (9 Dec 2026) |
| Next.js scaffold, Supabase auth, role claim hook (report 4.1.1, 4.7.2–4.7.3) | Built |
| Public catalogue and worker directory (report 4.1.4–4.1.5, 4.7.4–4.7.6) | Built (city filter; more filters next) |
| Worker application form (report 4.7.1, 4.1.2) | Built |
| Document upload for applications (CNIC photos, certificates), HR viewing via signed links | Built |
| Rate limiting and malware scanning for public uploads | Planned (before any public launch) |
| HR review queue, verification records, approve and activate (BR-023 to BR-031) | Built |
| Booking flow, status changes and reviews (report 4.7.7, 4.1.6, 4.1.15) | Built |
| Block starting a shift before its booked date (Pakistan time) | Built |
| Reviews and ratings | Planned (database functions done) |
| Embedded video calls for interviews (report 4.1.8, 4.7.10) | Planned |
| Notifications, including job start and end alerts (report 4.1.10–4.1.11) | Planned |
| Payment recording and commission ledger *(beyond FYP)* | Planned |
| Admin: worker suspension and termination, review moderation, services on/off and editing, HR/admin roles, audit log | Built |
| Admin: disputes, account suspension for clients, adding new categories | Planned |

## Phase 2: trust and payments
The report's monitoring features, improved: opt-in live session during a shift (4.1.7, 4.1.14), consented session recording (4.1.16), route tracking during the shift (4.1.9, 4.1.12) and worker recommendation (4.1.13). Also: payment gateway, Urdu interface, verification API *(beyond FYP)*.

## Phase 3: scale
More cities, organisational clients, native apps if usage justifies them.
