## Description

Agents read `docs/agents/` one file at a time, so the cost of a task depends on the size of the doc it opens. Nothing today limits that size. Write the rule down so oversized docs are caught at review.

## Expected Behavior

`docs/agents/contributing.md` states that:

- every file under `docs/agents/`, except those in `issues/` and `plans/`, should stay under 300 lines (`wc -l`), as a best-effort target;
- a larger doc is split into a hub at the original path plus a sibling folder named after it, with one file per concern and subfolders for areas;
- the hub holds a purpose paragraph and one summary line per part (a table if bullets would push it over the ceiling);
- a part may exceed the ceiling if splitting further would fragment one topic, and the PR says why;
- duplicated content gets one canonical home, and the other place links to it;
- the ceiling is measured in lines only and enforced by PR review, with no automation.

Out of scope: splitting any file, and adding a linter or CI check. If `AGENTS.md` changes, bump its `_Last updated:` line.

## Scope

- The ceiling covers every doc under `docs/agents/`, including `external/` and `specs/`.
- `issues/` and `plans/` are exempt: they are short-lived working files.
- Spec folders keep the layout defined in `docs/agents/specs.md` (a `README.md` index per feature). The hub-plus-sibling-folder layout is for permanent docs, and existing folders indexed by a `README.md` are not renamed.

## Docs that grow past the ceiling

A PR that pushes a doc over 300 lines either splits it, or opens a follow-up issue for the split and links it in the PR description. A follow-up is acceptable so that a split is not mixed into an unrelated change. Docs already over the ceiling are handled by the other sub-issues of #81.

## Placement

`docs/agents/contributing.md` gains a "Documentation" section holding the whole rule, and one line in "Definition of Done for PRs" pointing at it, so reviewers check it.

## How to split

The rule also states that, in a split:

- text moves verbatim, with changes limited to heading levels, relative link paths, hub lines and duplicates replaced by links;
- the original path stays as the hub, and no heading is lost or duplicated;
- inbound links and anchors are re-pointed to the part that now holds the section;
- `AGENTS.md`, `docs/agents/index.md` and `docs/agents/summary.md` are updated where they cover the doc;
- these checks are done by hand, and the PR says so.

## Verification

Manual PR review. The change is documentation only, with no automated tests, no compatibility impact and no performance or security impact beyond cheaper doc reads.
