# Issue: Remove old references to issues

## Description

The permanent docs cite the issues, PRs and commits that introduced features or changes, as full GitHub links and as bare `#N` mentions. Remove those historical references so the docs describe only the current behavior of the system, or its planned behavior (specs). Then add a written rule so they don't come back.

## Problem

Issue references record history, not behavior. They clutter the docs, go stale, and in some places point at issues that don't exist in this repo (copied from Kerghan) or describe states that are already past. Known occurrences:

```
docs/agents/specs.md  (3 link(s))
    https://github.com/darthjee/citadel/issues/1
    https://github.com/darthjee/citadel/issues/25
    https://github.com/darthjee/citadel/issues/53

docs/agents/modules/auth/user-approval.md  (3 link(s))
    https://github.com/darthjee/citadel/issues/1
    https://github.com/darthjee/kerghan/issues/389
    https://github.com/darthjee/kerghan/issues/394
```

There are also bare `#N` mentions in `architecture/proxy.md`, `architecture/caching.md`, `architecture/backend.md`, `modules/todo.md`, `.claude/agents/backend.md` and `.claude/agents/frontend.md`.

## Expected Behavior

- The in-scope docs don't cite the issue, PR or commit that introduced something.
- Only the allowed exceptions remain (see Scope).
- Rules that today depend on issue numbers (the proxy/backend upgrade and rollback rules) are kept, reworded by behavior.
- `AGENTS.md` and the `specs.md` lifecycle state the rule, so future spec folds don't bring references back.

## Solution

### Scope

In scope: every **historical** issue/PR/commit reference, whether a full GitHub URL or a bare `#N`, in:

- `docs/agents/**`, excluding `docs/agents/issues/`, `docs/agents/plans/` and active spec folders under `docs/agents/specs/<feature>/` (tied to issues by design);
- `.claude/agents/*.md`;
- `AGENTS.md`, `CLAUDE.md`, `README.md`.

Out of scope (kept):

- References to **pending upstream work** that describe future behavior, e.g. `darthjee/tent#306` in `docs/agents/architecture/caching.md`.
- Links to **external documentation** (e.g. the Kerghan feature page `blob/main/...` URL), since they describe behavior, not history.
- `#N` that are not issue references (stack-trace frames `#0`, `#1` and PHP's `parameter #1` in `docs/agents/external/tent/reference.md`).

### Per reference

| Location | Reference | Action |
|---|---|---|
| `docs/agents/specs.md` "Completed specs" table | `Epic` column (#1, #25, #53) and "specs were `…`, removed by #7 / #32 / #56" in each feature cell | Drop the `Epic` column and those clauses. The table keeps **Feature** and **Folded into**. |
| `docs/agents/modules/auth/user-approval.md` "Reference" section | Kerghan epic #389, docs fold #394, Kerghan commits, Citadel epic #1 | Keep only the Kerghan feature-page link and the "Citadel adaptations" paragraph. Drop the issue and commit links. |
| `docs/agents/architecture/backend.md` (~line 364) | "return with the first owner-scoped controller (#31)" | Out of date: owner-scoped controllers exist and `owner-scoped.coverage.spec.ts` already asserts `> 0` routes. Rewrite it to describe the current state. |
| `docs/agents/modules/todo.md` (~line 5) | "owner-context mechanism (#26–#30)" | Replace with a link to `architecture/owner-context.md`. |
| `.claude/agents/backend.md` (~line 60) | "see the `tsconfig.json` history around issue #24" | Keep the explanation (dropping `incremental: true` fixed it). Drop the history pointer. |
| `.claude/agents/frontend.md` (~line 130) | "being migrated (#227–#230)" | These issues don't exist in this repo. Drop the parenthetical. |
| `docs/agents/architecture/proxy.md` "Rollout" and `docs/agents/architecture/caching.md` "Upgrade and rollback" | "pre-#42 proxy", "#43 backend" | Keep both rules (derived projects may still need that upgrade) but describe the versions by behavior: a proxy that **caches user-scoped responses per caller** (opt-in, keyed by token) must be live before a backend that **no longer sends `X-Skip-Cache` on user-scoped responses**, and the proxy must never be rolled back below per-caller caching while such a backend is live. |

### Preventing regressions

- Add a rule to `AGENTS.md` (documentation conventions): permanent docs describe current or planned behavior. They never cite the issue, PR or commit that introduced something. Upstream issues tracking pending external changes are the exception.
- Amend the `docs/agents/specs.md` Lifecycle (steps 3–4): when folding a spec into the permanent docs, drop its issue/commit references. Spec files' **Reference** sections may cite them while the spec is active, but those citations are not carried into the permanent docs. A Completed-specs entry records only the feature and where it was folded into.
- No CI/lint check is added: the written rules plus the one-time grep below are enough.

### Backward compatibility

- No skill or agent parses the `Epic` column of `docs/agents/specs.md`. `arcanum-split-issue` only reads the hub to find specs by topic.
- Docs-only change: no runtime, API or data impact.

### Verification

Run this over the in-scope paths. It should return only the allowed exceptions listed in Scope:

```sh
grep -rnE 'github\.com/[^ )]*/(issues|pull|commit)/|(^|[^A-Za-z0-9/&])#[0-9]+' \
  docs/agents AGENTS.md CLAUDE.md README.md .claude/agents \
  --exclude-dir=issues --exclude-dir=plans --exclude-dir=specs
```

## Benefits

- Docs read as a description of the system, not a changelog.
- Removes stale and wrong references (e.g. issues copied from Kerghan, past "will return with #31" notes).
- Projects derived from this template no longer inherit references to the template's issue tracker.
