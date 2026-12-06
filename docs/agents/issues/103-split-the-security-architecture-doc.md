# Issue: Split the security architecture doc

## Description

`docs/agents/architecture/security.md` has 307 lines, over the 300-line ceiling for agent docs. Split it into a hub plus parts, so an agent only pays for the topic it needs. One PR, this file only. Docs only: no behaviour change.

## Problem

Agents that need one security topic (e.g. the owner-scoped review checklist) load the whole 307-line file, and the file breaks the documented 300-line ceiling.

## Expected Behavior

- `docs/agents/architecture/security.md` still exists and is a hub: `# Security`, the existing intro paragraph verbatim, then one summary line per part with its link (in the style of `docs/agents/summary.md`).
- Five parts under `docs/agents/architecture/security/`, one per concern:

  | Part | Original section |
  |---|---|
  | `csrf.md` | `## CSRF` with all its subsections |
  | `per-caller-cache.md` | `## Per-caller proxy cache` |
  | `session-lookup-gate.md` | `## Session-lookup gate` with `Non-disclosure`, `Races`, `Accepted risks and costs` |
  | `owner-scoped-data.md` | `## Owner-scoped data` with every subsection up to and including `What structural tests cannot catch` |
  | `review-checklist.md` | `### Review checklist` |

- No `accepted-risks.md`: each accepted-risk subsection belongs to one topic and stays with it.
- Every inbound reference points at the part that now holds its target, and every link and anchor resolves.
- Hub and every part are under 300 lines.

## Solution

### Rules for the split

- Text moves verbatim: no rewording, merging or dropping. Only heading levels, relative link paths, the new hub lines and any duplicate replaced by a link may change. Stub sections stay stubs.
- Each part promotes its top section heading to `#` and its subsections one level up.
- Every heading of the original ends up in exactly one part.
- Hub and parts stay under 300 lines (`wc -l`), best effort; a part that must exceed it to avoid fragmenting a topic is justified in the PR.
- The original has no whole-area overview table, so the hub holds no table.

### Links inside the parts

- In-document anchors become links to the sibling part: `#per-caller-proxy-cache` → `./per-caller-cache.md`, `#session-lookup-gate` → `./session-lookup-gate.md`.
- Outbound links gain one `../` level: `./caching.md` → `../caching.md` (anchors kept, e.g. `#known-limits`), `./owner-context.md` → `../owner-context.md` (anchors `#tests`, `#what-to-assert` kept). The `../modules/auth.md` link sits in the intro, which stays in the hub at the old path, so it is unchanged.

### Inbound references

Old anchor → new target:

| Old target | New target |
|---|---|
| `security.md#csrf` | `security/csrf.md` |
| `security.md#per-caller-proxy-cache` | `security/per-caller-cache.md` |
| `security.md#session-lookup-gate` | `security/session-lookup-gate.md` |
| `security.md#owner-scoped-data` | `security/owner-scoped-data.md` |
| `security.md#review-checklist` | `security/review-checklist.md` |

Files to update:

- `docs/agents/architecture/backend.md` (`#csrf`)
- `docs/agents/architecture/owner-context.md` (`#owner-scoped-data`, `#review-checklist`)
- `docs/agents/modules/auth.md` (`#csrf`, `#session-lookup-gate`)
- `docs/agents/modules/auth/user-approval.md` (`#session-lookup-gate`)
- `docs/agents/modules/auth/organizations.md` (`#owner-scoped-data`)
- `docs/agents/specs.md` Organizations row → `security/owner-scoped-data.md`
- Plain-text path mentions are re-pointed too:
  - `docs/agents/environment-variables.md` (allowlist / CSRF note) → `docs/agents/architecture/security/csrf.md`
  - `docs/agents/backend/routes/auth.md` ("Response time is not equalised") → `docs/agents/architecture/security/session-lookup-gate.md` (section `Non-disclosure`)
- `docs/agents/architecture.md` keeps linking the hub; its description stays accurate.
- `.claude/agents/*.md`, `docs/agents/index.md`, `docs/agents/summary.md`, code comments and the `Makefile` have no reference to this doc today. If implementation finds one: agent files are re-pointed to the right part; code comments and the `Makefile` keep pointing at the hub. Bump the `_Last updated:` line of `AGENTS.md` only if `AGENTS.md` changes.

### Verification (manual, no CI job checks docs)

- `wc -l` on the hub and every part.
- Compare the headings before and after: none lost, none duplicated.
- Every relative link in the touched files resolves, including anchors.
- Grep the repository for `architecture/security.md` and `security.md#` to find missed inbound links.
- State in the PR that these checks were done by hand.

### Out of scope

- Fixing the `recover.json` timing gap documented under `Non-disclosure`: tracked in #113. Its text moves verbatim here.

## Benefits

- Agents load only the security topic they need; reviewers can load the checklist alone.
- The docs respect the 300-line ceiling again.
