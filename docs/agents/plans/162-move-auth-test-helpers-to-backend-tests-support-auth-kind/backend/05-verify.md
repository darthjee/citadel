# Verify

Compare the final commit against the baseline from step 01.

1. `yarn test --listTests`: same files (the helper move changes no spec path).
2. `yarn test`: `Test Suites:` / `Tests:` lines identical.
3. `yarn coverage`: `total` in `coverage/coverage-summary.json` identical.
4. `yarn lint`: passes.
5. `yarn tsc --noEmit -p tsconfig.json`: no new error versus baseline, zero `TS2307` on a relative specifier.
6. `git diff -M --stat main`: 22 renames plus import-line, comment and docs edits only.
7. Structure: `backend/tests/auth/support/` does not exist; `ls backend/tests/auth/*test-support.ts` finds nothing; `backend/tests/support/auth/` holds only the six kind directories.
8. References: `grep -rn "tests/auth/support\|auth/[a-z.-]*test-support" --exclude-dir=node_modules . | grep -v "docs/agents/issues/\|docs/agents/plans/"` returns nothing (other than the `in-memory-repo.ts` integration-spec comment, which #163 handles).

## Files to Change
- none
