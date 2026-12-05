# Backend Plan: Consolidate overlapping auth/admin e2e coverage

Main plan: [plan.md](plan.md)

## Overview
Remove overlapping e2e coverage so the later splits of `auth.controller.refresh-logout.e2e-spec.ts` and `admin.controller.review.e2e-spec.ts` (Epic #78) move code instead of copying duplicates. This touches test files only, all in `backend/src/auth/tests/`.

## Context
- The refresh-logout file has a top-level `status check` block with 7 tests. Six of them are the pure `status.json` contract. The seventh, `sets the X-Skip-Cache header`, duplicates `auth.controller.skip-cache.e2e-spec.ts` > `is set on the anonymous status response`, which also checks `x-cache-allow` and `cache-control`.
- `admin.controller.review.e2e-spec.ts` has an `access control` block (`it.each(['approve.json', 'deny.json'])` for 401 and for 403 "changing nothing"). It also has status-specific `search.json`/`edit.json` tests, which overlap with `admin.controller.e2e-spec.ts`.
- `admin.controller.e2e-spec.ts` writes one `it` per route in `when the caller is unauthenticated` and `when the caller is authenticated but not an admin`. It has no `it.each` matrix, and none is introduced.
- Decisions from the issue discussion:
  - approve/deny access control becomes per-route `it`s;
  - moved admin tests are renamed (new outer describe), with an old → new mapping in the PR;
  - `admin.controller.e2e-spec.ts` may land slightly over 12 KB;
  - no non-disclosure test is touched.

## Steps

- [01 — Capture the before baseline](backend/01-capture-baseline.md)
- [02 — Extract the status.json contract spec](backend/02-extract-status-spec.md)
- [03 — Move approve/deny access control into the admin e2e](backend/03-move-access-control.md)
- [04 — Move status-specific search/edit tests into the admin e2e](backend/04-move-search-edit.md)
- [05 — Verify names, coverage, lint and sizes](backend/05-verify.md)

## CI Checks
- `backend`: `docker-compose run citadel_placeholder_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)

## Notes
- Never run `yarn`/`node` on the host: everything goes through docker-compose.
- `auth.controller.user-status.e2e-spec.ts` and the `by account status` block of the refresh-logout file must not change at all.
- Relative imports use explicit `.js` extensions. No new support module is required. If one is added anyway, it must not register `beforeEach`/`afterEach` at import time.
- The PR description must list:
  - (a) removed duplicates: `AuthController (e2e) status check sets the X-Skip-Cache header`, plus any literal duplicate dropped in step 04;
  - (b) the old → new full-name mapping for every moved admin test;
  - (c) the final size of `admin.controller.e2e-spec.ts`.
