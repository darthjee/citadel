# Plan: Split the security architecture doc

Issue: [103-split-the-security-architecture-doc.md](../../issues/103-split-the-security-architecture-doc.md)

## Overview

Docs-only change. `docs/agents/architecture/security.md` (307 lines) becomes a short hub. Its four `##` sections move into five part files under `docs/agents/architecture/security/`, with `Review checklist` taken out of `Owner-scoped data` into its own part. Every inbound reference is then re-pointed to the part that holds its target, and the result is checked by hand.

## Context

- Section sizes today: `CSRF` 102 lines, `Per-caller proxy cache` 22, `Session-lookup gate` 66, `Owner-scoped data` 111 (its last ~17 lines are `### Review checklist`). Every part ends up well under 300 lines.
- Text moves **verbatim**. Only heading levels, relative link paths, the new hub lines and any duplicate replaced by a link may change.
- No `accepted-risks.md`: each accepted-risk subsection stays with its topic.
- `docs/agents/index.md`, `docs/agents/summary.md`, `.claude/agents/*.md`, code comments and the `Makefile` have no reference to `security.md` today, so they are not touched. Re-check with grep during step 03.
- Documentation is architect scope; no specialist agent has work.

## Steps

- [01 — Create the part files](plan/01-create-parts.md)
- [02 — Turn security.md into the hub](plan/02-rewrite-hub.md)
- [03 — Re-point inbound references](plan/03-repoint-inbound.md)
- [04 — Verify by hand](plan/04-verify.md)

## Notes

- No CI job checks docs; verification is manual and must be stated in the PR.
- The `recover.json` timing gap under `Non-disclosure` moves verbatim; the fix is tracked in #113.
- Keep a copy of the original file (e.g. `git show origin/main:docs/agents/architecture/security.md`) for the heading and text comparison in step 04.
