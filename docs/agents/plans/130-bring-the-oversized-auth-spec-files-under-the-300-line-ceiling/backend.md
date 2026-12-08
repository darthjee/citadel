# Backend Plan: Bring the oversized auth spec files under the 300-line ceiling

Main plan: [plan.md](plan.md)

## Overview
This is test and lint-config work only, all inside `backend/`. No production code changes.

## Context
- `backend/src/auth/tests/auth-cleanup.service.spec.ts` is 373 lines. Its top 40 lines are local
  scaffolding (the `DeleteCall`/`RepoMock` types, `repoMock()`, `ago()`, the `NOW`/`DAY_MS`/`WEEK_MS`
  constants) plus a `beforeEach` that builds `AuthCleanupService` from five repo mocks, a config map,
  a scheduler registry and a logger, and an `afterEach` that stops the cron jobs. Its `describe`
  blocks are `run`, five per-table retention blocks, `non-positive retentions` and `onModuleInit`.
- `backend/src/auth/tests/auth.controller.recovery.e2e-spec.ts` is exactly 300 lines, with three
  blocks: `recover flow`, `reset-password flow` and `by account status`. The last two each define an
  almost identical helper that captures the plaintext token from the `password-recovery.requested`
  event (`requestRecoveryToken(email)` and `recoveryToken()`). `by account status` also defines
  `recover(email)`, `resetPassword(token)` and `setStatus(status)`.
- `backend/eslint.config.mjs` (~line 155-165) has a spec-files block
  (`**/*.spec.ts`, `**/*.e2e-spec.ts`, `**/*.integration-spec.ts`) that sets Jest globals and turns
  `'max-lines': 'off'`. Source files get `'max-lines': ['warn', { max: 300 }]`.
- No other backend `.ts` file is at or above 300 lines. The largest are `account.service.spec.ts`
  (298) and `authorization-request.service.ts` (296).
- `support/repo.ts` already exports a generic `RepoMock<T>` / `repoMock<T>()`. The cleanup helpers
  need **different names** to avoid confusion (e.g. `DeleteRepoMock` / `deleteRepoMock()`).

## Steps

- [01 — Extract the auth-cleanup test support module](backend/01-extract-auth-cleanup-support.md)
- [02 — Split the auth-cleanup spec by concern](backend/02-split-auth-cleanup-spec.md)
- [03 — Extract recovery request helpers and split the recovery e2e spec](backend/03-split-recovery-e2e-spec.md)
- [04 — Enable max-lines for backend spec files](backend/04-enable-max-lines-for-specs.md)

## CI Checks
- `backend`: `docker-compose run citadel_placeholder_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)

## Notes
- **Do not lose tests.** Before you start, record the number of executed tests in the two original
  files, e.g. `docker-compose run citadel_placeholder_tests yarn jest auth-cleanup.service auth.controller.recovery.e2e --verbose`,
  leaving out `recovery-throttle`. After the split, confirm the new files add up to the same count.
  Test names stay word-for-word the same.
- Run `wc -l` on every touched or new file under `backend/src/auth/tests/`. Each one must be
  **< 300** lines.
- Keep the security-relevant cases word-for-word: the same answer for unknown, denied, pending and
  approved emails; a denied user's token rejected before hashing; refresh-token revocation on reset.
- New e2e file names must not be mistaken for `auth.controller.recovery-throttle.e2e-spec.ts`.
- Run every package or runtime command through `docker-compose`, never on the host.
