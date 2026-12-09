# CLAUDE.md

Follow [AGENTS.md](AGENTS.md); it applies to Claude in full. Additionally:

- Start each session by reading `docs/PROJECT_CONTEXT.md` §3 (status) and the latest entry in `docs/RECONSTRUCTION_LOG.md`.
- The next build step is described in `docs/IMPLEMENTATION_PROMPT.md`. Work in the order it gives; finish a slice with tests before starting the next.
- Run `make test` before every commit and report the real counts.
- Ask before: adding a paid service, changing an ADR, deploying, or anything that touches real user data.
