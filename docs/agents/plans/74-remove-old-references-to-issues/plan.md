# Plan: Remove old references to issues

Issue: [74-remove-old-references-to-issues.md](../../issues/74-remove-old-references-to-issues.md)

## Overview

A docs-only cleanup. It removes historical issue, PR and commit references from the permanent docs (`docs/agents/**`, `.claude/agents/*.md`, root instruction files) and rewords the two rules that depend on issue numbers in terms of behavior. It then writes the "no historical references" rule into `AGENTS.md` and the `specs.md` lifecycle. No code, CI or runtime change.

## Context

Permanent docs should describe current or planned behavior, not which issue introduced what. Allowed exceptions, which stay:

- upstream issues that track pending external changes (`darthjee/tent#306` in `architecture/caching.md`);
- links to external documentation (the Kerghan feature page `blob/main/...`);
- `#N` that are not issue references (stack frames `#0`/`#1` and PHP's `parameter #1` in `external/tent/reference.md`).

Excluded from the sweep: `docs/agents/issues/`, `docs/agents/plans/`, and active spec folders under `docs/agents/specs/<feature>/`.

No specialist agent owns these files: they are documentation and agent definitions, which belong to the architect.

## Steps

- [01 — Clean the specs hub and state the fold rule](plan/01-specs-hub.md)
- [02 — Trim the user-approval Reference section](plan/02-user-approval-reference.md)
- [03 — Reword the proxy/backend upgrade and rollback rules](plan/03-rollout-rules.md)
- [04 — Remove the remaining bare `#N` mentions](plan/04-bare-mentions.md)
- [05 — Add the AGENTS.md rule and verify](plan/05-agents-rule-and-verify.md)

## CI Checks

None apply: CI runs backend/frontend/proxy tests and lint only, and no docs job exists. Verification is the grep in step 05.

## Notes

- Line numbers in the step files are approximate (as of `origin/main` at planning time); match on the quoted text.
- Don't change `docs/agents/index.md` or `docs/agents/summary.md` unless an edited doc's abstract stops being accurate. None is expected to.
