# Plan: Split the auth routes doc

Issue: [105-split-the-auth-routes-doc.md](../../issues/105-split-the-auth-routes-doc.md)

## Overview

Split `docs/agents/backend/routes/auth.md` (304 lines, over the 300-line ceiling) into a hub of about 50 lines plus four parts under `docs/agents/backend/routes/auth/`. Text moves verbatim. Then re-point the inbound links, update the doc indexes, and run the manual checks. The change is docs-only and owned by the architect: no specialist agent's scope covers `docs/agents/`.

## Context

The file mixes endpoint contracts, shared gate behavior, cache policy, the cookie shape and a source-file map. Its layout today:

| Lines | Section | Destination |
|---|---|---|
| 1–16 | H1 + intro (both controllers and services) | hub, verbatim |
| 17–18 | `## Endpoints` | hub, as the heading over the two endpoint-part lines |
| 19–152 | 7 classic `AuthController` endpoints (`###`) | `auth/classic-endpoints.md` |
| 153–226 | 5 device-authorization endpoints (`###`) | `auth/device-authorization-endpoints.md` |
| 227–268 | `## Shared behavior` (`### Gate 401`, `### Error codes`, `### Cache policy`) | `auth/shared-behavior.md` |
| 269–285 | `## Access token cookie` | `auth/access-token-cookie.md` |
| 286–304 | `## Source files` | hub, verbatim |

The parts follow the existing precedent in `docs/agents/modules/auth/user-approval.md`: an H1, then one "Part of [...](../auth.md)." back-link line.

The gap around `PATCH /auth/account.json` (no endpoint contract) is out of scope and tracked in #111.

## Steps

- [01 — Create the parts and rewrite the hub](plan/01-create-parts-and-hub.md)
- [02 — Re-point inbound links](plan/02-repoint-inbound-links.md)
- [03 — Update the doc indexes](plan/03-update-doc-indexes.md)
- [04 — Verify by hand](plan/04-verify-by-hand.md)

## CI Checks

No CI job in `.circleci/config.yml` checks `docs/agents/`. Verification is manual (step 04), and the PR must say so.

## Notes

- `AGENTS.md`, `.claude/agents/*.md`, code comments and the `Makefile` don't reference `backend/routes/auth.md` today (checked with grep), so none of them should change. Re-run the grep in step 04 in case `main` moved.
- If `AGENTS.md` does change after all, bump its `_Last updated:` line.
- Heading slugs stay the same when only the heading level changes, so anchors only need a new path, not a new fragment.
