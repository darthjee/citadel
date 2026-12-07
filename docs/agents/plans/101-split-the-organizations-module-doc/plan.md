# Plan: Split the organizations module doc

Issue: [101-split-the-organizations-module-doc.md](../../issues/101-split-the-organizations-module-doc.md)

## Overview

Split `docs/agents/modules/auth/organizations.md` (416 lines) into a summary-only hub plus seven parts under `docs/agents/modules/auth/organizations/`, and re-point every inbound reference that targets a specific section. Docs only, no behaviour change. Follows the approach of #104 (auth module doc, PR #118), #103 and #105.

## Context

Section map of the current file (line numbers on `main` at planning time — re-check before editing):

| Lines | Section | Target |
|---|---|---|
| 1–13 | `# Auth — Organizations` + two intro paragraphs | hub (kept verbatim) |
| 15–51 | `## Design principles` (`### What exists today`, `### Current limitations`) | `model-and-roles.md` |
| 52–69 | `## Terminology` | `model-and-roles.md` |
| 70–120 | `## Tables` (`### Invariants`, `### What the tables deliberately do not have`, `### Logical references from owner-scoped modules`) | `tables.md` |
| 121–166 | `` ## `OrganizationService` `` (`### The port binding`, `### Response`) | `service.md` |
| 167–188 | `## Routes (OrganizationController)` — route table, name rules, cache | `routes.md` (the table is **not** copied into the hub) |
| 189–343 | `## Frontend` + 9 subsections | `frontend.md` (≈155 lines, one file) |
| 344–378 | `## Edge cases` (`### Nothing is deletable`) | `edge-cases.md` |
| 379–416 | `## Testing` (incl. "Rules the tests must keep encoding") | `testing.md` |

Decisions taken while refining the issue: edge cases and testing get two separate parts; the route table lives only in `routes.md`; `frontend.md` is not split further.

## Steps

- [01 — Create the parts](plan/01-create-parts.md)
- [02 — Rewrite the hub](plan/02-rewrite-hub.md)
- [03 — Re-point inbound references](plan/03-repoint-inbound-references.md)
- [04 — Update index and summary](plan/04-update-index-and-summary.md)
- [05 — Verify by hand](plan/05-verify.md)

## CI Checks

None: no CI job checks `docs/`. Step 05 covers verification, and the PR must say the checks were done by hand.

## Notes

- Text moves verbatim. The only allowed changes are heading levels, relative link paths, and the hub lines.
- Every part sits one folder deeper than the original, so every relative link gains one `../` (e.g. `../../architecture/…` → `../../../architecture/…`, `../todo.md` → `../../todo.md`, `../auth.md` → `../../auth.md`).
- The in-file link `[Nothing is deletable](#nothing-is-deletable)` (Current limitations, ~line 47) becomes `edge-cases.md#nothing-is-deletable`.
- Code comments (`backend/src/database/migrations/20261107120015-auth-create-organizations.ts`, `backend/src/auth/entities/organization.entity.ts`) and the `Makefile` keep pointing at the hub.
- `AGENTS.md` only mentions organizations generically (line 24); change it (and bump `_Last updated:`) only if it describes this doc's structure.
