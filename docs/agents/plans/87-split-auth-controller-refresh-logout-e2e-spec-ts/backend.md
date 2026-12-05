# Backend Plan: Split auth.controller.refresh-logout.e2e-spec.ts

Main plan: [plan.md](plan.md)

## Overview
Split the 217-line (9743 byte) `auth.controller.refresh-logout.e2e-spec.ts` into `auth.controller.refresh.e2e-spec.ts`, `auth.controller.logout.e2e-spec.ts` and `auth.controller.account-state.e2e-spec.ts`, and delete the original. The split is for cohesion (the account-state matrix is a separate concern); size and helper deduplication were already handled by #92 and #93.

## Context
- Each new file keeps the outer `describe('AuthController (e2e)', ...)` wrapper and calls `useTestApp()` synchronously inside it, reading app and repos through the returned getters.
- `refresh`, `logout` and `status` already live in `auth/tests/support/session-requests.ts`; `tokenRowOf` and `activeTokenRowsOf` in `auth/tests/support/token-rows.ts`. No helper deduplication remains and no new support module should be needed.
- `setStatus()` is used only by the `by account status` block, so it stays local to the account-state file.
- `by account status` must stay whole (its `status check` and `refresh` sub-blocks drive the same pending/denied/approved fixtures).
- No other file references `refresh-logout` besides the issue file itself.

## Steps

- [01 — Capture the baseline](backend/01-capture-baseline.md)
- [02 — Split the spec](backend/02-split-spec.md)
- [03 — Verify](backend/03-verify.md)

## CI Checks
- `backend`: `docker-compose run citadel_placeholder_tests yarn lint` (CI job: backend lint)
- `backend`: `docker-compose run citadel_placeholder_tests yarn coverage` (CI job: backend tests/coverage)

## Notes
- Never run `yarn`/`npm`/`node` on the host; everything goes through `docker-compose`.
- Relative imports need explicit `.js` extensions (NodeNext ESM).
- No production source changes; no assertion deleted or weakened; size target of 12 KB per touched spec is orientation only.
- Outer `describe` names, nested `describe` names and every `it` title must stay byte-identical, including the `\'` escape in the session-wide logout test title.
