# AGENTS.md

Instructions for any engineer or AI coding agent working in this repository.

## Read first
1. [docs/PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md): what the product is and what exists.
2. [docs/RECONSTRUCTION_LOG.md](docs/RECONSTRUCTION_LOG.md): decisions and known gaps.
3. The spec for the area you touch: [docs/system-design/](docs/system-design/) for data, [docs/architecture/](docs/architecture/) for services, [design/](design/) for UI.

## Commands
```bash
make db-up      # disposable Postgres 17 in Docker on port 54329
make test       # apply all migrations + seed to a fresh database, run the tests
make db-down    # remove the container
```
Prerequisites: Docker, Python 3.11+. `make test` installs `requirements-dev.txt` into `.venv`.

## Rules
- **Schema changes are new migration files** in `supabase/migrations/` named `<UTC timestamp>_<slug>.sql`. Never edit a migration that has been applied anywhere shared.
- **Every new table gets RLS in the same migration**, plus tests in `tests/db/` that prove who can and cannot read and write it. A table without policies must stay closed.
- **Privileged workflows** (approving a worker, changing status or rate, deleting user data) run in security-definer SQL functions or Edge Functions with the service role, never with grants to `authenticated`.
- **The JWT claim `user_role`** is the only source of a user's role in policies. Never trust a role from request input or user metadata.
- **Data:** use only synthetic data. No real names, CNIC numbers, phone numbers or addresses, anywhere, including tests and screenshots.
- **Secrets:** never commit `.env`, keys or Supabase service-role keys. Use `.env.example` for names only.
- **Honesty:** don't mark features as done unless code and tests exist. Update the status table in `docs/PROJECT_CONTEXT.md` and add a dated entry to `docs/RECONSTRUCTION_LOG.md` when you finish something significant.
- **Monitoring features** (recording, live video, location) must stay consent-gated as described in `docs/architecture/security-and-privacy.md`.

## Definition of done
Tests pass locally and in CI; new behaviour has tests; docs updated; no secrets or personal data in the diff.
