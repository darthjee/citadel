# Plan: Document the 300-line ceiling for agent docs

Issue: [99-document-the-300-line-ceiling-for-agent-docs.md](../../issues/99-document-the-300-line-ceiling-for-agent-docs.md)

## Overview

Write the 300-line ceiling and the hub-plus-parts convention into `docs/agents/contributing.md`, so oversized agent docs are caught at PR review. Documentation only: no file is split and no check is automated.

## Context

Agents read `docs/agents/` one file at a time, so the cost of a task depends on the size of the doc it opens. Nothing limits that size today. Eight docs are over 300 lines; the other sub-issues of #81 split them. This issue only writes the rule. The agreed decisions are in the issue file: scope (everything under `docs/agents/` except `issues/` and `plans/`, with spec folders keeping the layout in `specs.md`), what to do when a PR pushes a doc over the ceiling, placement, and how to split.

## Implementation Steps

### Step 1 — Add a "Documentation" section to `contributing.md`

Add `## Documentation` after `## Code Organization` (before `## Dependency Injection`), holding the whole rule:

- Ceiling: every file under `docs/agents/`, except `issues/` and `plans/`, stays under 300 lines (`wc -l`), as a best-effort target measured in lines only and enforced by PR review (no linter or CI job).
- Layout: a larger doc becomes a hub at the original path plus a sibling folder named after it, one file per concern, subfolders for areas. The hub holds a purpose paragraph and one summary line per part (a table if bullets would push it over the ceiling). Spec folders keep the `README.md` layout from `specs.md`, and existing folders indexed by a `README.md` are not renamed.
- Exception: a part may exceed the ceiling if splitting further would fragment one topic, and the PR says why.
- Duplicates: duplicated content gets one canonical home and the other place links to it.
- How to split: text moves verbatim, changing only heading levels, relative link paths, hub lines and duplicates replaced by links; the original path stays as the hub; no heading is lost or duplicated; inbound links and anchors are re-pointed to the part that holds the section; `AGENTS.md`, `index.md` and `summary.md` are updated where they cover the doc; the checks are done by hand and the PR says so.
- Growth: a PR that pushes a doc over 300 lines either splits it or opens a follow-up issue and links it in the PR description.

### Step 2 — Point the Definition of Done at it and update the routers

- In `## Definition of Done for PRs`, add one bullet: docs stay within the ceiling described in [Documentation](#documentation).
- In `docs/agents/summary.md`, extend the `Contributing` entry to mention the documentation ceiling. Check `docs/agents/index.md` and `AGENTS.md` for a description of `contributing.md` that needs the same update, and bump `AGENTS.md`'s `_Last updated:` line only if it changes.

## Files to Change

- `docs/agents/contributing.md` — new `## Documentation` section and one Definition of Done bullet.
- `docs/agents/summary.md` — mention the ceiling in the Contributing entry.
- `docs/agents/index.md` and `AGENTS.md` — only if their `contributing.md` descriptions need it (then bump the `AGENTS.md` date).

## Notes

- No CI job covers `docs/agents/`, so there are no local commands to run. Verify by hand: `wc -l` on the touched files, and check that every relative link resolves.
- Do not split any existing doc here. That belongs to the other sub-issues of #81.
- `AGENTS.md` describes the spec layout differently from `specs.md` (`<topic>.md` plus a folder, against a `README.md` index). That is out of scope here; do not change either.
