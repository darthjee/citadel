# Plan: Split the Tent reference doc

Issue: [100-split-the-tent-reference-doc.md](../../issues/100-split-the-tent-reference-doc.md)

## Overview

Turn `docs/agents/external/tent/reference.md` (503 lines) into a hub of about 80 lines and five parts under `docs/agents/external/tent/reference/`. The hub keeps the five short quick-reference tables. The long topics move to the parts word for word. Every in-page and inbound anchor is then rewritten against the file that now holds the section.

## Context

- This is a docs-only change in `docs/agents/`, which the architect owns. No specialist agent has work, and no CI job checks docs.
- It follows the same pattern as the recent splits #103 (security architecture) and #105 (auth routes).
- Current line ranges in `reference.md`:
  - Hub: `# Reference` and the five tables (Container paths, Handlers, Middlewares, Cache matchers, Rule matchers), lines 1–50.
  - `access-log.md`: `## Access log`, lines 51–121.
  - `server-identity.md`: `## Server identity`, lines 122–174.
  - `output-guard.md`: `## Stray output`, lines 175–319.
  - `php-error-output.md`: `## PHP error output` up to the end of `#### Environment variables`, lines 320–462.
  - `upgrade-notes.md`: `### Upgrade note`, lines 463–501, promoted to the part's top heading.
  - Back-link `[← Back to How to Use darthjee/tent](../how-to-use-tent.md)`, line 503. It stays in the hub.
- `# safe` and `# combined` (lines 87 and 90) are inside a code block. They are not headings.

## Steps

- [01 — Create the five parts](plan/01-create-parts.md)
- [02 — Rewrite reference.md as the hub](plan/02-rewrite-hub.md)
- [03 — Fix links and verify](plan/03-fix-links-and-verify.md)

## Notes

- Heading levels: in each part the section's `##` becomes `#`, and its subheadings move up one level. `### Upgrade note` becomes `# Upgrade notes` (the plural matches the file name). That is a heading-level and name change only. If the verbatim rule should be strict, keep `# Upgrade note`.
- `AGENTS.md`, `docs/agents/index.md` and `docs/agents/summary.md` only link to `external.md`, not to the Tent subpages. No change is expected there, so `AGENTS.md`'s `_Last updated:` line stays as is. Re-check this in step 03.
- `.claude/agents/proxy.md` links to `how-to-use-tent.md`, not to `reference.md`. No change is expected.
