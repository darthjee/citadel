# Plan: Pidgey: create the implementation issues

Issue: [55-pidgey-create-the-implementation-issues.md](../../issues/55-pidgey-create-the-implementation-issues.md)

## Overview
Create six GitHub issues (A, B, C1, C2, C3, E, as decided in the issue's "Breakdown") from the spec in `docs/agents/specs/pidgey/`, link them as sub-issues of epic #53, state their order, list them as blockers in #56, and record their numbers in the spec's work-area table. No code is implemented here.

## Context
The spec (#54) is merged. Epic #53 is already `Split`. Issue #56 is the wrap-up that folds the spec into the permanent docs and must not start before the implementation issues are merged. All six issues are owned by `backend`; there is no `infra` issue.

## Steps

- [01 — Draft the six issue bodies](plan/01-draft-issue-bodies.md)
- [02 — Create the issues in dependency order](plan/02-create-issues.md)
- [03 — Link blockers in #56 and fill the spec table](plan/03-link-and-bookkeeping.md)

## Notes
- Create issues in dependency order (A, B, C1, C2, C3, E) so every body can name real blocker numbers.
- Issues are created with `spawn_issue.sh <repo> 53 "<title>" <body_file> --as-subissue`, so each is a native sub-issue of #53.
- Each body must be understandable without opening the epic: goal, spec link, "Required tests" copied from the spec file, owner `backend`, blockers, and the line "A change to a spec decision updates the spec in the same PR".
- B, C1 and C2 must not accept `pidgey` in `MAIL_METHOD_NAMES`; only C3 does (see the issue's decisions).
- C1, C2 and C3 mention a read-only `security` agent review.
- No CI checks apply: only GitHub issues and docs change.
