# Issue: Split the auth module doc

## Description

`docs/agents/modules/auth.md` has 388 lines, which is over the 300-line limit for agent docs. Split it into a hub plus parts, so an agent only reads the topic it needs. One PR for this file only. This is part of epic #81.

## Problem

An agent that needs one auth topic, such as the device-authorization state machine or the admin authorization rules, has to read the whole 388-line file. The file also breaks the 300-line limit set by #81.

## Expected Behavior

- `docs/agents/modules/auth.md` stays at the same path and becomes a short hub: the original intro paragraph, then one summary line per part with its link (in the style of `docs/agents/summary.md`). The hub has no route table.
- Every section of the original lives in exactly one part under `docs/agents/modules/auth/`.
- Every file that links to or mentions a specific auth section points to the part that now holds it.
- The hub and every part stay under 300 lines.

## Solution

### Parts

Under `docs/agents/modules/auth/`. This folder already holds `organizations.md` and `user-approval.md`; leave those two files as they are, except for re-pointing their links.

| Part | Original sections |
|---|---|
| `routes.md` | `## Routes` (the intro, the classic 5-row route table and the notes after it), `### Organization routes`, and the "Registration also logs in" bullet (see CSRF below) |
| `admin-user-routes.md` | `### Admin tool routes (AdminController, /admin prefix)` |
| `entities.md` | `## Entities (auth_ table prefix)`, including the `RevokedReason` table |
| `jwt-refresh-flow.md` | `## JWT/refresh-token flow`, without its `### Session-lookup gate` subsection |
| `session-lookup-gate.md` | `### Session-lookup gate` |
| `device-authorization.md` | `## Device-authorization flow` and all its subsections (entity, routes, status machine, poll-token contract, enumeration safety, hardening limits) |
| `admin-authorization.md` | `## Admin authorization` |
| `events.md` | `` ## `user.registered` event `` and `` ## `password-recovery.requested` event `` |
| `testing.md` | `## Testing` |

### CSRF section

`## CSRF protection` repeats the security doc, which owns the CSRF posture (`docs/agents/architecture/security/csrf.md`, split in #103/#114, so this issue is no longer blocked). Replace the section with a one-line link to `../architecture/security/csrf.md` in the hub, and say so in the PR.

The section ends with a bullet that is not about CSRF: "**Registration also logs in**: `POST /auth/register.json` issues a token pair immediately...". Move it verbatim to `routes.md`, after the notes that follow the route table, so the link replacement drops no text.

### Inbound references

Re-point each reference to the part that holds its target. Markdown links:

- `architecture/security.md` (intro: "Per-module details (JWT, refresh tokens, admin authorization) live in..."): link the hub, or the relevant parts if that reads better.
- `architecture/security/session-lookup-gate.md`: `../../modules/auth.md#session-lookup-gate` → `../../modules/auth/session-lookup-gate.md`.
- `modules/auth/organizations.md` and `modules/auth/user-approval.md` (two links, one of which lists "entities (`auth_users.status`, refresh-token sessions, ...)"): point to the matching part. For a link that means the module as a whole, keep the hub.
- `product.md`, `index.md`, `summary.md`: these describe the module as a whole and keep the hub. `index.md` and `summary.md` must also list the new parts (see Rules).

Plain-text path mentions that name a specific section get the part's path. Generic mentions of the module keep the hub:

- `architecture/backend.md`: "column-level detail lives in `modules/auth.md`'s..." → `entities.md`; "`modules/auth.md`'s 'Admin authorization' section" → `admin-authorization.md`. Its two generic mentions (the intro line and the `src/` tree comment) keep the hub.
- `architecture/frontend.md` (`## Auth flow` and the authorization-requests page):
  - The "Device-authorization flow" section mention → `device-authorization.md`.
  - The "JWT/refresh-token flow" mention → `jwt-refresh-flow.md`.
  - The "backend contract behind all of this" mention after the authorization-requests page → `device-authorization.md`.
  - The "request/response contract" mention above the `AccountsClient` list covers both classic and device-authorization routes, so it keeps the hub.
- `flow.md` (the rotating refresh-token mention) → `jwt-refresh-flow.md`.
- `folder-structure.md` and `architecture/modular-pattern.md`: generic, so they keep the hub.

The comment in `.gitguardian.yaml`, code comments and the `Makefile` keep pointing to the hub. No file in `.claude/agents/` references `modules/auth.md` today; if one does by the time this issue is worked, re-point it to the right part.

### Rules for the split

- The parts live in the sibling folder named after the original file, one file per concern.
- Text moves verbatim: no rewording, merging or dropping. Only heading levels (promoted to match the new file), relative link paths (one level deeper: `../` → `../../`, `auth/x.md` → `x.md`), the new hub lines and the CSRF duplicate replaced by a link may change. Stub sections stay stubs.
- Every heading of the original, except the `# Module — Auth` title (which stays in the hub) and `## CSRF protection` (replaced by a link), ends up in exactly one part.
- Hub and parts stay under 300 lines (`wc -l`), best effort. A part may go over if splitting it further would break up one topic; say why in the PR.
- Anchors are rewritten for the part that now holds the section.
- `AGENTS.md`, `docs/agents/index.md` and `docs/agents/summary.md` describe the new structure wherever they cover this doc. Bump the `_Last updated:` line of `AGENTS.md` if it changes.

### Verification (by hand, because no CI job checks docs)

- `wc -l` on the hub and every part.
- Compare the headings before and after: none lost, none duplicated (other than the two exceptions above).
- `diff` the original body against the concatenated parts with heading levels normalised. The only differences should be link rewrites, the CSRF section and the moved bullet.
- Every relative link in the touched files resolves, including anchors.
- Grep the repository for `modules/auth.md` and `auth.md#` to find inbound links that were missed.
- Say in the PR that these checks were done by hand.

## Benefits

- An agent reads one auth topic (typically 20–100 lines) instead of 388 lines.
- The 300-line limit from #81 holds for the auth module doc.
- The CSRF posture is documented in one place only (the security doc).
