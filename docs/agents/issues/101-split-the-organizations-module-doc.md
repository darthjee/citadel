# Issue: Split the organizations module doc

## Description

`docs/agents/modules/auth/organizations.md` has 416 lines, over the 300-line ceiling for agent docs. Split it into a hub plus parts, so an agent only pays for the topic it needs. One PR for this file only.

The file already sits inside `docs/agents/modules/auth/`, the parts folder of the auth hub created by #104. Its own parts go one level deeper, in `docs/agents/modules/auth/organizations/`.

## Solution

### Parts

Under `docs/agents/modules/auth/organizations/` (approximate sizes from the current file):

| Part | Original sections | ~Lines |
|---|---|---|
| `model-and-roles.md` | Design principles (incl. What exists today, Current limitations), Terminology | 55 |
| `tables.md` | Tables (incl. Invariants, What the tables deliberately do not have, Logical references from owner-scoped modules) | 51 |
| `service.md` | `OrganizationService` (incl. The port binding, Response) | 46 |
| `routes.md` | Routes (`OrganizationController`): route table, name rules, cache classes, invalidation | 22 |
| `frontend.md` | Frontend and all its subsections | 155 |
| `edge-cases.md` | Edge cases (incl. Nothing is deletable) | 35 |
| `testing.md` | Testing (incl. the rules the tests must keep encoding) | 38 |

`frontend.md` stays one file: at about 155 lines it is under the ceiling, so it is not split further.

The hub keeps the title, the existing intro paragraphs (purpose and cross-references to Owner context, Todo, Security and `routes/orgs.md`) and one summary line per part. The route table moves to `routes.md` with the rest of its section, and the hub links to it instead of copying it.

### Inbound links

Current references to the file (re-checked after #103 and #104 merged):

- `architecture/backend.md`: the tree comment (line 65) keeps the hub; the `auth_organizations` row → `tables.md`; `#the-port-binding` → `service.md#the-port-binding`.
- `architecture/frontend.md`: `#frontend` → `frontend.md`.
- `architecture/owner-context.md`: general reference keeps the hub; `#the-port-binding` → `service.md#the-port-binding`; `#frontend` → `frontend.md` (or the subsection it means).
- `architecture/security/owner-scoped-data.md` (was `architecture/security.md` before #103).
- `backend/routes/orgs.md`.
- `modules/auth.md` (hub).
- `modules/auth/entities.md`: `organizations.md#tables` → `organizations/tables.md` (was `modules/auth.md#tables` before #104).
- `modules/auth/routes.md`.
- `modules/todo.md`, `product.md`, `specs.md`, `index.md`, `summary.md`.
- `.claude/agents/architect.md` and `.claude/agents/product-owner.md`.

The hub moves no files, so links into it still resolve. Each link that targets a specific section is re-pointed to the part that now holds it.

### Rules for the split

- The original path stays valid and becomes the hub: a purpose paragraph, then one summary line per part with its link (in the style of `docs/agents/summary.md`). Any table whose value is a whole-area overview stays in the hub.
- The parts live in a sibling folder named after the original file, one file per concern.
- Text moves verbatim: no rewording, merging or dropping. Only heading levels, relative link paths (the parts are one level deeper, so every `../` gains a level), the new hub lines and any duplicate replaced by a link may change. Stub sections stay stubs.
- Every heading of the original ends up in exactly one part.
- Hub and parts stay under 300 lines (`wc -l`), best effort. A part may go over if splitting further would break up one topic; say why in the PR.
- Inbound links point at the right part, not the hub, when the exact target is known. Anchors are rewritten against the part that now holds the section.
- `AGENTS.md`, `docs/agents/index.md` and `docs/agents/summary.md` describe the new structure where they cover this doc. Bump the `_Last updated:` line of `AGENTS.md` if it changes.
- In `.claude/agents/*.md`, re-point references to the right part. Code comments and the `Makefile` keep pointing at the hub.

### Verification (manual, no CI job checks docs)

- `wc -l` on the hub and every part.
- Compare the headings before and after: none lost, none duplicated.
- Every relative link in the touched files resolves, including anchors.
- Grep the repository for the old path and its anchors to find missed inbound links.
- State in the PR that these checks were done by hand.

## Benefits

- An agent that needs one organizations topic (for example the port binding or the frontend switcher) loads about 50–150 lines instead of 416.
- Brings `docs/agents/modules/auth/` in line with the other hub-and-parts docs (#100, #103, #104, #105).
