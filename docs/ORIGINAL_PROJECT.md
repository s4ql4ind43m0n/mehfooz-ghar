# The original project (2022–2023)

Everything here describes the final-year project as it was. The rebuilt version is described in [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md).

Labels: **Verified** (in the FYP report or the original source code) · **Inferred** · **User-stated** (my own account, not in the artefacts) · **Unverified**.

## Summary

| | |
| --- | --- |
| Name | Mehfooz Ghar ("safe home") — **Verified** |
| Type | Final-year project, BS Computer Science, FAST-NUCES Lahore, FAST School of Computing — **Verified** |
| Team | Three students and a faculty supervisor — **Verified** |
| Submitted | May 2023 — **Verified** (report cover) |
| Product | Web platform connecting families and organisations with HR-vetted home-care and domestic workers, called *Muhafiz* ("guardian") — **Verified** |
| Code | React single-page app, Firebase, hosted on GitHub Pages; seven commits on 23 April 2023 under my GitHub account — **Verified** |

## My role

I was the **team lead**. I conceived the product and covered database design, solution architecture, UI/UX design, and front- and back-end development, and I advised the other team members on their parts — **User-stated**.

Supporting evidence:
- Every commit in the original source repository is under my account — **Verified**.
- The exported report file is named after me ("saqlain edit mg.docx") — **Verified**; that I edited the final report is **Inferred**.

The report is co-authored and does not break down individual contributions. I already had about two years of professional full-stack experience when the project started — **User-stated**.

## The problem it addressed (Verified, report ch. 1–2)

Families in Pakistan who need care for elderly, ill or young relatives rely on word of mouth, agencies or hospitals. Hiring is fragmented, worker credentials are hard to check, and families have little visibility into how care is delivered. Skilled care workers, meanwhile, lack a trusted way to find work. The report links the project to UN SDG 3 (good health) and SDG 8 (decent work).

## Roles in the original design (Verified)

- **Client / customer** — books a worker, requests permanent staff, gives feedback.
- **Muhafiz (worker)** — applies, is vetted, takes jobs.
- **HR / manager** — reviews applicants (identity check via NADRA was proposed), interviews and approves them.

## Features (report ch. 4)

| Feature | In the report | In the code |
| --- | --- | --- |
| Sign up / sign in (client, worker) | Verified | Pages exist; authentication was commented out in the last commit — **Verified** |
| Browse categories and subcategories (medical, caretaker, other staff) | Verified | Verified (category cards) |
| Search and filter workers | Verified | Partial: static JSON data — **Verified** |
| Book an appointment | Verified | Form page exists — **Verified** |
| Request a permanent staff member; special-job form | Verified | Application and contact forms exist — **Verified** |
| Worker application form | Verified | Verified |
| Admin panel / view users / add employee | Report mentions HR | Pages exist — **Verified** |
| Feedback and ratings | Verified | Not found |
| Online interview / live video call | Verified: redirect to Google Meet ("start meeting") | Not found in the source — **Unverified** |
| "Online surveillance (optional)": client watches the worker's shift through a phone camera; recording of sessions | Verified as a requirement | Not implemented — **Verified** absence |
| Live route tracking with Google Maps; GPS status | Verified as a requirement | Not implemented |
| Notifications at job start and end | Verified as a requirement | Not implemented |

## Technology (Verified unless marked)

| Layer | Choice | Evidence |
| --- | --- | --- |
| UI | React 18.2 (Create React App 5), react-router 6, MUI 5 + MUI X Data Grid, Bootstrap 5, MDB UI Kit, styled-components, Sass, Font Awesome | `package.json` |
| Data | Firebase 9: Authentication (email/password), Cloud Firestore, Cloud Storage (report: NoSQL, chosen for easy CRUD and hosting) | `firebase-config.js`; report §5.1.10 |
| HTTP | axios; jsonwebtoken / jwt-decode listed (use not confirmed) | `package.json` |
| Video | Google Meet, by redirect | report §5.1.6 |
| Maps | Google Maps API (proposed) | report §3.2.2 |
| Hosting | GitHub Pages | `package.json` `homepage` |
| Tooling | VS Code | report §5.1.11 |
| Planned next | MongoDB back end via axios | report §8.4 |

Architecture in the report: MVC (high- and low-level diagrams), an architectural context diagram, a class diagram, sequence diagrams and an ER diagram (report ch. 4–5). Those diagrams are not reproduced here; the rebuilt data model is in [system-design/erd.md](system-design/erd.md).

## Access control in the original (Verified from source)

Firebase Authentication had no built-in user groups or roles, so I implemented role-based access in the React app:
- separate sign-up and sign-in flows for clients and workers, with workers choosing a category at sign-up;
- the admin was recognised by comparing the signed-in email with one designated admin address, then routed to the admin pages;
- role-specific routes for the admin panel, user lists by type and employee forms.

A route guard (`RequireAuth`) existed but was commented out in the last commit.

**Lesson carried into the rebuild:** client-side checks decide what the UI shows, but they cannot protect data. The Firebase web config is public by design, so anyone could call Firestore directly. Firebase's own answer is custom claims set with the Admin SDK and enforced in Security Rules; neither is in the repository. The rebuild enforces roles in the database (row-level security keyed on a server-minted `user_role` claim) and tests them.

## What the original did not have

No back-end API, no server-side role enforcement (no custom claims, no Firestore or Storage security rules in the repository), no automated tests beyond the Create React App default, no CI, no video or GPS integration.

## Known issues in the original artefacts

- Report stack drift: Firebase in chapters 4–5, MongoDB in chapter 8.
- "Google Meet API" for embedded calls does not exist; Meet can only be linked to.
- The plagiarism declaration is dated 29/05/2022 against a May 2023 cover (likely a typo).
- The source repository contains a JSON file of people's contact details and a Firebase web configuration. Neither is reused here.

## Artefacts not published

The report (co-authored academic work), the original source and build, team members' details, the stock photography and any Firebase configuration stay private.
