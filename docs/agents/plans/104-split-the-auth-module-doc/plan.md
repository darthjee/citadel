# Plan: Split the auth module doc

Issue: [104-split-the-auth-module-doc.md](../../issues/104-split-the-auth-module-doc.md)

## Overview

Split `docs/agents/modules/auth.md` (388 lines) into a summary-only hub plus nine parts under `docs/agents/modules/auth/`, replace its duplicate CSRF section with a link to the security doc, and re-point every inbound reference that targets a specific section. Docs only, no behaviour change. Part of epic #81; follows the same approach as #103 (security doc, PR #114) and #105 (auth routes doc).

## Context

Section map of the current file (line numbers on `main` at planning time — re-check before editing):

| Lines | Section | Target |
|---|---|---|
| 1–7 | `# Module — Auth` + intro paragraph | hub |
| 9–37 | `## Routes` (intro, 5-row classic route table, notes) | `routes.md` |
| 38–81 | `### Admin tool routes` | `admin-user-routes.md` |
| 82–89 | `### Organization routes` | `routes.md` |
| 90–100 | `## CSRF protection` | replaced by a hub link to `../architecture/security/csrf.md` |
| 101–152 | `## Entities` | `entities.md` |
| 153–188 | `## JWT/refresh-token flow` (ends with the "Registration also logs in" bullet) | `jwt-refresh-flow.md` |
| 189–229 | `### Session-lookup gate` | `session-lookup-gate.md` |
| 230–311 | `## Device-authorization flow` + 6 subsections | `device-authorization.md` |
| 312–336 | `## Admin authorization` | `admin-authorization.md` |
| 337–357 | the two event sections | `events.md` |
| 358–388 | `## Testing` | `testing.md` |

`organizations.md` and `user-approval.md` already live in `modules/auth/` and are left as they are, except for re-pointing their links.

## Steps

- [01 — Create the parts](plan/01-create-parts.md)
- [02 — Rewrite the hub](plan/02-rewrite-hub.md)
- [03 — Re-point inbound references](plan/03-repoint-inbound-references.md)
- [04 — Update index and summary](plan/04-update-index-and-summary.md)
- [05 — Verify by hand](plan/05-verify.md)

## CI Checks

None: no CI job checks `docs/`. Step 05 covers verification, and the PR must say the checks were done by hand.

## Notes

- Text moves verbatim. The only allowed changes are heading levels, relative link paths, hub lines and the CSRF section → link.
- Expected sizes: `device-authorization.md` ≈ 82 lines and `routes.md` ≈ 37 lines; every part is well under 300.
- `.gitguardian.yaml`, code comments and the `Makefile` keep pointing to the hub.
- Nothing in `.claude/agents/` references `modules/auth.md` today. Re-check with grep in step 03.
