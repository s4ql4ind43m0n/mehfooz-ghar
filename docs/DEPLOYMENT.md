# Deployment

Nothing is deployed yet. This is the plan from [architecture/environments-and-operations.md](architecture/environments-and-operations.md) and ADR-10 to ADR-12, with the order of steps.

## Environments
| Tier | Database | App | Purpose |
| --- | --- | --- | --- |
| Local | `supabase start` (or `make db-up` for tests only) | `next dev` | Development |
| Staging | Separate Supabase project (free tier) | Vercel preview deployments | Review every pull request |
| Production | Supabase Pro, Singapore region | Vercel Pro | Real users |

## Release steps (production)
1. CI green on `main` (migrations replay from empty; RLS tests pass).
2. `supabase db push` to staging; smoke-test the booking and application flows.
3. Take a manual backup or confirm the daily backup exists.
4. `supabase db push` to production; Vercel promotes the same commit.
5. Check error tracking and uptime for 30 minutes.

**Rollback:** migrations are forward-only. Revert the app by promoting the previous Vercel deployment; fix data with a new migration. Restore from backup only for data loss.

## Cost (July 2026 estimate, recheck before committing)
Roughly USD 70 a month at MVP: Supabase Pro $25, Vercel Pro $20, Webflow $25 for marketing pages, with Daily.co, Resend, Sentry and uptime monitoring inside free tiers. Breakdown and 10x scenario: [environments-and-operations.md §7](architecture/environments-and-operations.md). A portfolio demo can run free: Supabase free tier + Vercel Hobby, with synthetic data only.

## Before the first public deployment
- Legal review of data-protection obligations and the worker contract.
- Privacy policy and terms; consent text for data processing.
- Domain and email sender verification.
- Load real secrets only in Supabase and Vercel settings.
