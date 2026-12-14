# Verify against the baseline

Run through Docker Compose and compare with step 01:

1. `yarn test --listTests` — same count; same sorted set of basenames.
2. `yarn test` — `Test Suites:` / `Tests:` summary identical.
3. `yarn coverage` — `total` block of `coverage/coverage-summary.json` identical.
4. `yarn lint` — passes.
5. `yarn tsc --noEmit -p tsconfig.json` — no new error versus baseline and zero `TS2307` on a
   relative (`./`, `../`) specifier.
6. `git diff -M --stat main` — only the 25 renames (with import-line edits) plus
   `docs/agents/modules/auth/testing.md`.
7. `ls backend/tests/auth/` — none of the 25 files remain at the top level; `login/` has 8,
   `session/` 9, `account/` 8 files, exactly the ones listed.
8. Reference grep from step 04 returns nothing.

Integration specs are not run (nothing they import is touched).

## Files to Change

- None (verification only).
