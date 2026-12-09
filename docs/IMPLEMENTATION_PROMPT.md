# Implementation brief for the next build phase

Give this file to a coding agent together with the repository. It builds the web app on top of the tested database layer.

---

You are building the Mehfooz Ghar web app. Read `AGENTS.md`, `docs/PROJECT_CONTEXT.md` and `docs/RECONSTRUCTION_LOG.md` first. The database layer in `supabase/` is done and tested; do not weaken its policies to make the app work. If the app needs new access, add a migration with policies and tests.

## Stack (fixed by ADRs in docs/architecture/tech-stack-decision.md)
Next.js App Router, TypeScript (strict), Tailwind using the tokens in `design/design-system.md`, `@supabase/ssr` and `supabase-js`, Zod for input validation, Vitest for unit tests, Playwright for end-to-end tests. Layout: `docs/architecture/project-scaffold.md` (put the app in `web/`).

## Build in this order; finish each slice with tests before the next

1. **Scaffold and auth.** Next.js app in `web/`; email/password sign-up and sign-in for clients; the custom access-token hook (SQL function plus `supabase/config.toml` entry) that copies `profiles.role` into the `user_role` claim; middleware that protects `/dashboard`, `/worker`, `/hr`, `/admin` by role. Tests: the hook's output for each role; middleware redirects.
2. **Public catalogue and directory.** Category and subcategory pages; worker directory from `worker_public_profiles` with filters for subcategory and city; worker detail page. Screens: `design/screen-specs.md` (public section). Tests: anonymous users see only published workers.
3. **Worker application.** Public multi-step form inserting into `worker_applications` (no read-back), with uploads to a private Storage bucket through a signed upload URL issued by an Edge Function. Add storage policies and tests.
4. **HR queue.** List and detail of applications; record verifications; an `approve-worker` Edge Function (service role) that creates the auth user, profile with role `worker`, and an unpublished `worker_profiles` row; publish/suspend actions. Add policies for `verifications` and `application_documents` with tests.
5. **Booking.** Client books a published worker (`appointments` insert); worker inbox; status changes only through `transition_appointment()`; client cancellation with reason. Playwright test for the whole happy path with synthetic users.
6. **Reviews.** After completion, the client submits through `submit_review()`; reviews on worker pages.
7. **Notifications.** Insert notification rows from Edge Functions on booking events; Realtime subscription for the in-app bell; email through Resend.
8. **Interviews.** Daily.co rooms created by an Edge Function, bound to an `interviews` row; recording off by default and only after both parties consent (`consents` rows).

## Non-negotiables
- Only synthetic data in seeds, fixtures and screenshots.
- WCAG 2.1 AA: keyboard access, labels, contrast from the design tokens, reduced-motion support.
- Every form validates on the server with Zod; error messages per `design/component-states.md`.
- No service-role key in the browser bundle (add a CI check).
- Update `docs/PROJECT_CONTEXT.md` §3 and `docs/RECONSTRUCTION_LOG.md` after each slice with real test counts.

## Done when
`make test` and the app's `npm test` and Playwright suites pass in CI; a reviewer can sign up, browse, book, complete and review a booking end to end on staging with synthetic accounts.
