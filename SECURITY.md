# Security

## Reporting
Please report suspected vulnerabilities privately through GitHub's "Report a vulnerability" (Security tab), not in public issues. Do not include real personal data in reports.

## Design principles
- Authorization lives in Postgres row-level security, tested in `tests/db/`. Tables without policies are closed.
- Roles come only from the server-minted JWT claim `user_role`; sign-up metadata cannot raise a role (tested).
- Identity documents, CNIC numbers, phone numbers and HR notes never appear in public views (tested).
- Privileged actions run as security-definer functions or Edge Functions with the service role.
- Monitoring features (recording, live video, location) are opt-in, consent-gated and time-limited.

Threat model, retention schedule and controls: [docs/architecture/security-and-privacy.md](docs/architecture/security-and-privacy.md).

## Data in this repository
Only synthetic data. No real names, identity numbers, contact details, keys or project configuration may be committed.
