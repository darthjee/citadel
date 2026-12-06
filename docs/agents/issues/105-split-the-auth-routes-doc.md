# Issue: Split the auth routes doc

## Description

`docs/agents/backend/routes/auth.md` has 304 lines, over the 300-line ceiling for agent docs. Split it into a hub plus parts, so an agent only pays for the topic it needs. One PR for this file only.

## Problem

The file mixes five concerns: thirteen endpoint contracts, shared gate behavior, cache policy, the access-token cookie shape and a source-file map. An agent that needs one of them pays for all 304 lines. It is one of the files Epic #81 commits to splitting.

## Expected Behavior

`docs/agents/backend/routes/auth.md` becomes a hub of about 50 lines that links to four parts under `docs/agents/backend/routes/auth/`. Each file is under 300 lines, no text is lost or reworded, and every inbound link and anchor resolves.

### Verification (manual, no CI job checks docs)

- `wc -l` on the hub and every part.
- Compare the headings before and after: none lost, none duplicated.
- Every relative link in the touched files resolves, including anchors.
- Grep the repository for the old path and its anchors to find missed inbound links.
- State in the PR that these checks were done by hand.

## Solution
### Proposed parts

Under `docs/agents/backend/routes/auth/`, four parts:

| Part | Original lines | Holds |
|---|---|---|
| `classic-endpoints.md` | 19–152 (~135) | The seven `AuthController` endpoints: login, register, refresh, logoff, status, recover, reset-password |
| `device-authorization-endpoints.md` | 153–226 (~75) | The five `AuthorizationRequestController` endpoints |
| `shared-behavior.md` | 227–268 (~42) | `## Shared behavior`: gate `401`, error codes, cache policy |
| `access-token-cookie.md` | 269–285 (~17) | `## Access token cookie` |

Each part promotes its top section to the part's H1, with the headings below it moved up one level to match. The file name is `shared-behavior.md` (American spelling), to match the `## Shared behavior` heading it holds.

### What stays in the hub

The hub (`docs/agents/backend/routes/auth.md`, about 50 lines) keeps:

- **The 16-line intro**, verbatim, as the purpose paragraph. It describes both controllers and their services, so it is a whole-area overview.
- **`## Endpoints`**, now holding the two summary lines for the endpoint parts. This keeps that heading in exactly one file, since its subsections are split across two parts.
- **`## Source files`**, verbatim. Its table maps files across both controllers, so it is a whole-area overview under the hub rule, and making it a part would create a 19-line file.
- One summary line plus link for `shared-behavior.md` and `access-token-cookie.md`.

Each part opens with a single back-link line under its H1, e.g. `Part of [Auth routes](../auth.md).`. This follows the existing convention in `docs/agents/modules/auth/user-approval.md` ("Part of the [Auth module](../auth.md)"), and it is the only new prose allowed in a part.

### Alternatives considered

- **Five parts, as first proposed, with `source-files.md` as its own part.** Rejected: the table is a whole-area overview, which the hub rule keeps in the hub, and the part would be only 19 lines.
- **Merging the cookie section into `shared-behavior.md`.** Rejected: the cookie shape is a separate concern, and keeping it apart costs nothing, since the rules ask for one file per concern.
- **Trimming instead of splitting** (the file is only 4 lines over the ceiling). Rejected: Epic #81 asks for a split by concern, because the file mixes endpoint contracts, gate behavior, cookie shape and a source map. Trimming would also break the verbatim rule.
- **Splitting the endpoint parts further** is not needed: the largest part is about 135 lines.

### Inbound links

`backend/routes.md`, `modules/auth` (several places), `modules/auth/user-approval.md`, `backend/routes/admin.md` (`#post-authreset-passwordjson`), `index.md` and `summary.md`.

### Link rewrites (edge cases)

- **Outbound links inside moved text** get one more `../`: `admin.md` becomes `../admin.md` in the error-codes table of `shared-behavior.md`, and `../../architecture/caching.md` becomes `../../../architecture/caching.md` in the cache-policy section.
- **The only inbound link with an anchor**: `backend/routes/admin.md:108` changes from `auth.md#post-authreset-passwordjson` to `auth/classic-endpoints.md#post-authreset-passwordjson`. The heading is unchanged apart from its level, so the slug stays the same.
- **Inbound links without an anchor** (`backend/routes.md`, `modules/auth.md` ×3, `modules/auth/user-approval.md` ×2, `index.md`, `summary.md`) point at the most specific part where the context is clear. For example, user-approval's "per-endpoint behavior and error codes" maps to the hub, because it spans several parts. Otherwise they keep pointing at the hub.

### Backward compatibility

The old path stays valid as the hub. Only one anchor elsewhere in the repo targets the old file (`admin.md:108`), and it is rewritten above. No redirect stub or anchor alias is needed.

### Out of scope

- **`PATCH /auth/account.json`** is a real endpoint (`AccountService`, `UpdateAccountDto`, `AccountEditAbuseGuardService`, e2e spec). The intro names it, but it has no per-endpoint contract, and its files are missing from `## Source files`. Filling that gap is new content, which the verbatim rule forbids. It is tracked in #111.
- **Performance and security:** not applicable, docs only.

### Rules for the split

- The original path stays valid and becomes the hub: a purpose paragraph, then one summary line per part with its link (in the style of `docs/agents/summary.md`). Any table whose value is a whole-area overview stays in the hub.
- The parts live in a sibling folder named after the original file, one file per concern.
- Text moves verbatim: no rewording, merging or dropping. Only heading levels, relative link paths, the new hub lines and any duplicate replaced by a link may change. Stub sections stay stubs.
- Every heading of the original ends up in exactly one part.
- Hub and parts stay under 300 lines (`wc -l`), best effort. A part may exceed it if splitting further would fragment one topic; say why in the PR.
- Inbound links point at the right part, not the hub, when the exact target is known. Anchors are rewritten against the part that now holds the section.
- `AGENTS.md`, `docs/agents/index.md` and `docs/agents/summary.md` describe the new structure where they cover this doc. Bump the `_Last updated:` line of `AGENTS.md` if it changes.
- In `.claude/agents/*.md`, re-point references to the right part. Code comments and the `Makefile` keep pointing at the hub.

## Benefits

- An agent reading one auth endpoint contract, the gate behavior or the cookie shape loads at most about 135 lines instead of 304.
- The doc follows the 300-line ceiling (#99) and the hub-plus-parts layout shared by the other Epic #81 splits.
