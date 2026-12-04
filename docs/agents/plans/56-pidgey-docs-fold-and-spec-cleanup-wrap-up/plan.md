# Plan: Pidgey: docs fold and spec cleanup (wrap-up)

Issue: [56-pidgey-docs-fold-and-spec-cleanup-wrap-up.md](../../issues/56-pidgey-docs-fold-and-spec-cleanup-wrap-up.md)

## Overview
A docs-only wrap-up of epic #53. Fold the remaining content of `docs/agents/specs/pidgey/` into the permanent docs (mostly `modules/pidgey.md`), check the existing Pidgey docs against the code, update `architecture/modular-pattern.md` and `external.md`, then delete the spec folder and move its entry to Completed specs in `specs.md`.

## Context
- #58 to #63 are merged. #63 already wrote `modules/pidgey.md`, the `PIDGEY_*` rows in `environment-variables.md`, `.env.dev.sample` and the `pidgey` entry in `modules/mail.md`.
- The issue's table says, for each part of the spec, whether to add it, only check it, or drop it.
- The code is the source of truth. A doc that disagrees with the code is fixed here. Code that seems wrong is reported as a new GitHub issue and is not changed here.
- Owner: `architect`. No specialist agent has work: no code, config or test changes.

## Steps

- [01 — Extend modules/pidgey.md](plan/01-extend-pidgey-module-doc.md)
- [02 — Check mail.md and environment-variables.md against the code](plan/02-check-mail-and-env-docs.md)
- [03 — Update modular-pattern.md and external.md](plan/03-modular-pattern-and-external.md)
- [04 — Complete the spec and delete the folder](plan/04-complete-spec-and-delete.md)

## Notes
- Docs only: no CI job checks markdown, so verification is the manual checks in step 04.
- Do not copy test lists, the per-image Node.js version table or references to the missing `pidgey-api` guide into the permanent docs.
- Use GitHub URLs or relative links that resolve. Never link to `specs/pidgey/` from the new text.
