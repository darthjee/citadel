# Plan: Split the backend architecture doc

Issue: [102-split-the-backend-architecture-doc.md](../../issues/102-split-the-backend-architecture-doc.md)

## Overview

Turn the 410-line `docs/agents/architecture/backend.md` into a short hub and move its 16 `##`
sections, verbatim, into 8 parts under `docs/agents/architecture/backend/`. Then re-point every
inbound doc/agent link to the part that now holds its target, and update `docs/agents/index.md`,
`docs/agents/summary.md` and `AGENTS.md`. Docs only: no code or config changes.

## Context

Agent docs have a 300-line ceiling. The sibling splits (#100, #101, #103, #104) used the same
approach: the original path becomes a hub (purpose paragraph, then one summary line per part),
and the parts live in a sibling folder named after the file. `docs/agents/modules/auth/organizations.md`
is a good model for the hub's shape.

Section → part mapping (line numbers from the current file):

| Part | Original `##` headings (lines) |
| --- | --- |
| `stack.md` | Stack (7–19) |
| `source-layout.md` | Layout (20–90) |
| `owned-tables.md` | Owned tables (91–108) |
| `build-and-data-source.md` | Build (109–122), Data source (133–140) |
| `validation-and-route-ids.md` | Routing convention (123–132), Body validation (290–316), Route ids (317–329), Dependency injection only (330–335) |
| `guards.md` | Origin Guard (CSRF) (141–149), Health probes (150–165), JWT Guard (166–174), Admin Guard (175–184), Owner context (185–214) |
| `error-responses.md` | Error responses (215–289) |
| `testing.md` | Testing (336–410) |

There is no `migrations.md`: the original has no Migrations section, and its migration text
stays where it is.

## Steps

- [01 — Create the parts and the hub](plan/01-create-parts-and-hub.md)
- [02 — Re-point inbound links](plan/02-repoint-inbound-links.md)
- [03 — Update index, summary and AGENTS.md](plan/03-update-index-summary-agents.md)
- [04 — Verify by hand](plan/04-verify.md)

## Notes

- Docs-only change. No CI job checks docs, so the checks in step 04 are manual. The PR must say they were done by hand.
- Code comments under `backend/src/**` and the `Makefile` keep pointing at the hub. Do not edit them.
- Every part should land well under 300 lines. The largest are Error responses, Testing and the
  guards bundle, each about 75 lines.
- `docs/agents/issues/` and `docs/agents/plans/` are removed before merge, as in the sibling PRs.
