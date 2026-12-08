# Issue: Bring the oversized auth spec files under the 300-line ceiling

## Description

Two backend test files are at or above the 300-line file ceiling:

| lines | file |
| --- | --- |
| 373 | `backend/src/auth/tests/auth-cleanup.service.spec.ts` |
| 300 | `backend/src/auth/tests/auth.controller.recovery.e2e-spec.ts` |

Both must be brought **below 300 lines** without losing any coverage. The work is to split the
specs and move shared behaviors, factories and fixtures into test support files.

## Problem

`AGENTS.md` sets a ceiling of 300 lines per file, but `backend/eslint.config.mjs` turns
`max-lines` **off** for `**/*.spec.ts`, `**/*.e2e-spec.ts` and `**/*.integration-spec.ts`
("Test doubles/fixtures legitimately grow past the source file limit"). Nothing flags spec files
that grow past the ceiling, and these two have done so. No other backend spec is over 300 lines
today; the next largest is `account.service.spec.ts` at 298.

## Expected Behavior

- Both files, and every new spec or support file, are strictly below 300 lines.
- Spec files get the same `'max-lines': ['warn', { max: 300 }]` rule as source files, and
  backend lint reports no `max-lines` warning.
- No test is removed or weakened. The number of `it` cases, counting each `it.each` /
  `describe.each` case, is the same before and after the split.
- The backend test suite and lint pass, run through `docker-compose`.

## Solution

### `auth-cleanup.service.spec.ts` (373 lines)

- Move the shared setup into a support file such as `tests/support/auth-cleanup.ts`:
  the `RepoMock` / `DeleteCall` types, `repoMock()`, `ago()`, the `NOW` / `DAY_MS` / `WEEK_MS`
  constants, and a builder that wires the five repo mocks, config, scheduler registry and logger
  into an `AuthCleanupService` (plus the `afterEach` job stop).
- Split the spec by concern, following the `<subject>.<concern>.spec.ts` naming already used in
  `auth/tests` (e.g. `admin.service.*.spec.ts`):
  - `auth-cleanup.service.run.spec.ts`: `run` (counts, logging, failure isolation).
  - `auth-cleanup.service.retention.spec.ts`: the per-table retention blocks and the
    non-positive-retention fallbacks.
  - `auth-cleanup.service.schedule.spec.ts`: `onModuleInit` (cron registration, `off`, ticks).

### `auth.controller.recovery.e2e-spec.ts` (300 lines)

- Split by flow:
  - `auth.controller.recovery.e2e-spec.ts`: the `recover` flow.
  - `auth.controller.reset-password.e2e-spec.ts`: the `reset-password` flow.
  - `auth.controller.recovery-status.e2e-spec.ts`: the `by account status` block.
- Move the local helpers of the `by account status` block (`setStatus`, `recover`,
  `resetPassword`), and any token-seeding setup the files share, into the existing support
  modules (`support/auth-requests.ts`, `support/token-rows.ts`,
  `support/password-reset-service.ts`) where they fit.

### Lint enforcement

In `backend/eslint.config.mjs`, remove only the `'max-lines': 'off'` rule from the spec-files block
and keep its Jest globals, so specs inherit the `warn` at 300 lines.

### Edge cases

- Each split e2e file stays self-contained and calls `useTestApp()` itself. That helper builds a fresh
  app for each test in `beforeEach` / `afterEach`. Module-level state, such as the cleanup spec's `NOW`,
  moves into the support module.
- New file names must not clash with, or be mistaken for, the existing
  `auth.controller.recovery-throttle.e2e-spec.ts`.
- The security-relevant cases must carry over unchanged: the same answer for unknown, denied,
  pending and approved emails (no account enumeration), rejection of a denied user's token, and
  refresh-token revocation on reset.

### Compatibility and performance

The change touches tests and lint config only. Production code, the API and the data stay as they
are. Jest finds specs by `testRegex: '.*\\.(spec|e2e-spec)\\.ts$'`, so the new files run without
config changes. The split costs no runtime, because e2e tests already build an app per test.

## Benefits

- Brings the backend back within the project's 300-line ceiling.
- Lint now flags spec files that grow too large, so they don't slip past again.
- Smaller, focused specs and reusable support helpers make the auth tests easier to navigate and extend.
