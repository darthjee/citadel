# Issue: Split the backend architecture doc

## Description
`docs/agents/architecture/backend.md` has 410 lines, over the 300-line ceiling for agent docs. Split it into a hub plus parts, so an agent only pays for the topic it needs. One PR for this file only.

## Expected Behavior
`docs/agents/architecture/backend.md` becomes a short hub. Its 16 `##` sections move verbatim into 8 parts under `docs/agents/architecture/backend/`. Every inbound link in docs and agent files points at the part that holds its target.

## Solution

### Proposed parts

Under `docs/agents/architecture/backend/`, one file per concern, mapped to the original `##` headings:

| Part | Original headings |
| --- | --- |
| `stack.md` | Stack |
| `source-layout.md` | Layout |
| `owned-tables.md` | Owned tables |
| `build-and-data-source.md` | Build, Data source |
| `guards.md` | Origin Guard (CSRF), Health probes, JWT Guard, Admin Guard, Owner context |
| `error-responses.md` | Error responses |
| `validation-and-route-ids.md` | Routing convention, Body validation, Route ids, Dependency injection only |
| `testing.md` | Testing |

There is no `migrations.md`. The original has no Migrations section, and its migration text stays in the sections that already hold it (Layout, Data source, Route ids, Testing).

The testing section tends to grow. Keep the full harness description in `testing.md` and only its entry points in the hub.

The intro paragraph (links to Modular Pattern and the Auth module) stays in the hub.

### Inbound links

Re-point each of these to the part that now holds its target, rewriting anchors against that part:

- `AGENTS.md` (lines 28 and 89)
- `docs/agents/architecture.md`
- `docs/agents/architecture/owner-context.md` (`./backend.md#body-validation`)
- `docs/agents/architecture/modular-pattern.md` (three references: stack/layout, "Routing convention", the documented DI exception)
- `docs/agents/architecture/frontend.md` (`## Error responses`)
- `docs/agents/backend/routes/orgs.md` (`#error-responses`)
- `docs/agents/contributing.md`
- `docs/agents/modules/auth/organizations.md` (`#owner-context`)
- `docs/agents/modules/auth/routes.md` (routing convention)
- `docs/agents/modules/auth/testing.md` (Testing)
- `docs/agents/modules/todo.md`
- `docs/agents/environment-variables.md` and `docs/agents/folder-structure.md`, when a single part is clearly the target; otherwise they keep the hub
- `.claude/agents/infra.md`

Code comments (`backend/src/**`) and the `Makefile` keep pointing at the hub.

### Rules for the split

- The original path stays valid and becomes the hub: a purpose paragraph, then one summary line per part with its link (in the style of `docs/agents/summary.md`). Any table whose value is a whole-area overview stays in the hub.
- The parts live in a sibling folder named after the original file, one file per concern.
- Text moves verbatim: no rewording, merging or dropping. Only heading levels, relative link paths, the new hub lines and any duplicate replaced by a link may change. Stub sections stay stubs.
- Every heading of the original ends up in exactly one part.
- Hub and parts stay under 300 lines (`wc -l`), best effort. A part may exceed it if splitting further would fragment one topic; say why in the PR.
- Inbound links point at the right part, not the hub, when the exact target is known. Anchors are rewritten against the part that now holds the section.
- `AGENTS.md`, `docs/agents/index.md` and `docs/agents/summary.md` describe the new structure where they cover this doc. Bump the `_Last updated:` line of `AGENTS.md` if it changes.
- In `.claude/agents/*.md`, re-point references to the right part.

### Verification (manual, no CI job checks docs)

- `wc -l` on the hub and every part.
- Compare the headings before and after: none lost, none duplicated.
- Every relative link in the touched files resolves, including anchors.
- Grep the repository for the old path and its anchors to find missed inbound links.
- State in the PR that these checks were done by hand.

## Benefits
Agents load only the backend topic they need (guards, error format, testing harness…) instead of the whole 410-line file.
