# Backend Plan: Split admin.controller.e2e-spec.ts

Main plan: [plan.md](plan.md)

## Overview
Split `backend/src/auth/tests/admin.controller.e2e-spec.ts` by moving its `when the caller is an admin > POST /admin/users/search.json` block into a new spec file. The `when the caller is an admin` setup moves into a shared support helper, which both files use. No production source changes.

## Context
- After #85, `admin.controller.e2e-spec.ts` is 13523 bytes / 381 lines, over the 12 KB orientation target of Epic #78:
  - lines 17–105: access control (`when the caller is unauthenticated`, `when the caller is authenticated but not an admin`), about 3.9 KB
  - lines 121–250: `POST /admin/users/search.json`, about 4.5 KB
  - lines 251–381: `recovery-link.json`, `send-recovery-email.json`, `edit.json`, about 4.6 KB
- The `when the caller is an admin` `beforeEach` (lines 110–119) registers `darthjee` first (`targetUserId = ctx.userRepo.rows[0].id`), then registers `obi-wan`, promotes it to admin and logs in (`adminCookie`).
- The search block depends on that order: `when q is omitted` expects `{ id: targetUserId, username: 'darthjee', … }`, and `by status` expects `[darthjee, obi-wan]` for `approved`. It also uses `seedUser` from `support/admin-review.ts`.
- `support/admin-review.ts` already exports `adminCookie(ctx)`, which registers `obi-wan`, promotes it and logs in. The new helper composes it.

## Steps

- [01 — Add the admin-with-target helper](backend/01-add-admin-with-target-helper.md)
- [02 — Extract the search.json spec](backend/02-extract-search-spec.md)
- [03 — Slim the original spec and verify](backend/03-slim-original-and-verify.md)

## CI Checks
- `backend`: `docker-compose run citadel_placeholder_tests yarn coverage` (CI job: `yarn_project` dir=backend, script=coverage, "Tests")
- `backend`: `docker-compose run citadel_placeholder_tests yarn lint` (CI job: `yarn_project` dir=backend, script=lint, "Check JS Lint")

## Notes
- Never run `yarn`/`node` on the host. Always go through `docker-compose`.
- Every test's full name must stay verbatim, including the outer `AdminController (e2e)` and `when the caller is an admin` wrappers. No duplicates are consolidated, so the before and after sorted `fullName` lists must be identical.
- Coverage of the source files under test must not drop below the #83 baseline.
- `useTestApp` must be called synchronously inside the outer `describe` body, and its getters must be read lazily. Never capture `ctx.userRepo` at describe time.
- Preserve `seedUser`'s reuse of the admin's `passwordDigest`. It is a deliberate performance choice.
- Relative imports use explicit `.js` extensions (NodeNext ESM).
