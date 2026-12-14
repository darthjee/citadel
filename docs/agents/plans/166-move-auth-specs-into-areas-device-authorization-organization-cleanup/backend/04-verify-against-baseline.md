# Verify against the baseline

Rerun the commands from step 01 and compare:

1. `yarn test --listTests`: same count, and the same sorted basenames.
2. `yarn test`: `Test Suites:` / `Tests:` identical.
3. `yarn coverage`: `total` block identical.
4. `yarn lint`: passes.
5. `yarn tsc --noEmit -p tsconfig.json`: no new error compared with the baseline, and zero `TS2307` on a `./` or `../` specifier.
6. `git diff -M --stat main`: only renames plus import-line edits (and the two doc files).
7. `find backend/tests/auth -maxdepth 1 -type f` prints nothing. `device-authorization/`, `organization/` and `cleanup/` hold exactly 11, 9 and 3 files.
8. `grep -rn` for the old flat paths (for example `tests/auth/owner-scoped`, `tests/auth/organization.`, `tests/auth/authorization-request`, `tests/auth/auth-cleanup`), excluding `docs/agents/issues/` and `docs/agents/plans/`, finds nothing.

Integration specs are not required (nothing they import is touched).

## Files to Change

- None (verification only).
