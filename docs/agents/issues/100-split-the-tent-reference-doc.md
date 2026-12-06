# Issue: Split the Tent reference doc

## Description

`docs/agents/external/tent/reference.md` has 503 lines, over the 300-line ceiling for agent docs. Split it into a hub plus parts, so an agent only pays for the topic it needs. One PR for this file only.

Current top-level sections and approximate sizes: Container paths (12 lines), Handlers (8), Middlewares (12), Cache matchers (7), Rule matchers (9), Access log (~70), Server identity (~55), Stray output (~145), PHP error output (~143, including its `### Upgrade note`, ~40 lines, which covers all three features: PHP error output, the output guard and server identity).

## Proposed parts

The five short quick-reference tables stay in the hub, in their current order: Container paths, Handlers, Middlewares, Cache matchers and Rule matchers (about 50 lines in all). They are the whole-area overview the doc exists for, and splitting them would make four files of 10–20 lines each.

The longer topics move to parts under `docs/agents/external/tent/reference/`: `access-log.md`, `server-identity.md`, `output-guard.md` (stray output), `php-error-output.md` and `upgrade-notes.md`. Names may be adjusted; keep the topic boundaries. The hub (tables, purpose paragraph, one summary line per part, back-link) should come to about 80 lines.

- `upgrade-notes.md` holds the `### Upgrade note` section that today sits under `## PHP error output`. It is moved out because its three blocks cover PHP error output, the output guard and server identity alike.
- The anchors that the `Container paths` table (now in the hub) and `Upgrade note` use (`#access-log`, `#overriding-the-defaults`, `#server-identity`, `#stray-output`, `#failed-requests`, `#failure-log-lines`, `#log-lines`, `#restoring-the-version-details`) become cross-part links.

## Inbound links

- `external/how-to-use-tent.md`: its Reference entry points at the parts and must agree with the hub.
- `external/tent/extending-tent.md`: `./reference.md#overriding-the-defaults` moves to the part that holds `### Overriding the defaults` (`php-error-output.md`).
- `.claude/agents/proxy.md` links to `how-to-use-tent.md`, not to this file. Check it, but no change is expected.
- Keep the back-link to `../how-to-use-tent.md` in the hub.
## Rules for the split

- The original path stays valid and becomes the hub: a purpose paragraph, then one summary line per part with its link (in the style of `docs/agents/summary.md`). Any table whose value is a whole-area overview stays in the hub.
- The parts live in a sibling folder named after the original file, one file per concern.
- Text moves verbatim: no rewording, merging or dropping. Only heading levels, relative link paths, the new hub lines and any duplicate replaced by a link may change. Stub sections stay stubs.
- Every heading of the original ends up in exactly one part. Lines inside fenced code blocks that start with `#` (`# safe`, `# combined`) are not headings.
- Hub and parts stay under 300 lines (`wc -l`), best effort. A part may exceed it if splitting further would fragment one topic; say why in the PR.
- Inbound links point at the right part, not the hub, when the exact target is known. Anchors are rewritten against the part that now holds the section.
- `AGENTS.md`, `docs/agents/index.md` and `docs/agents/summary.md` describe the new structure where they cover this doc. Bump the `_Last updated:` line of `AGENTS.md` if it changes.
- In `.claude/agents/*.md`, re-point references to the right part. Code comments and the `Makefile` keep pointing at the hub.

## Verification (manual, no CI job checks docs)

- `wc -l` on the hub and every part.
- Compare the headings before and after: none lost, none duplicated.
- Every relative link in the touched files resolves, including anchors.
- Grep the repository for the old path and its anchors to find missed inbound links.
- State in the PR that these checks were done by hand.
