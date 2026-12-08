# Extract the auth-cleanup test support module

Create `backend/src/auth/tests/support/auth-cleanup.ts` and move into it the scaffolding that
`auth-cleanup.service.spec.ts` defines today, so the split specs in step 02 can share it:

- The constants `NOW`, `DAY_MS` and `WEEK_MS`, and `ago(ms)`.
- The `DeleteCall` type and the delete-query-builder mock. Rename them to avoid clashing with the
  generic `RepoMock` / `repoMock` in `support/repo.ts`, e.g. `DeleteRepoMock` / `deleteRepoMock(affected)`.
- A harness builder, e.g. `useAuthCleanupHarness()`, that registers the `beforeEach` / `afterEach`
  hooks, the same pattern as `useTestApp()` in `auth.controller.e2e-test-support.ts`. It does three things:
  - builds the five repo mocks with the current affected counts (1-5), a mutable `config` record, a
    `schedulerRegistry` that collects `jobs`, a `logger` mock and the `AuthCleanupService`;
  - exposes all of them through getters on a returned context object;
  - stops every collected cron job in `afterEach`.

  Map the five repos to their table names in the harness, for example in a `retentions` table
  helper, so the `non-positive retentions` `describe.each` can keep using it.

Keep the existing behavior word-for-word: same values, same mock shapes, same `as never` /
`as unknown as` casts.

## Files to Change
- `backend/src/auth/tests/support/auth-cleanup.ts`: new; the shared constants, the mock factory and the harness.
