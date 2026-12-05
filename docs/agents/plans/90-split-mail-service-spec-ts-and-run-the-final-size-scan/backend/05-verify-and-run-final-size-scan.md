# Verify and run the final size scan
Through docker-compose:

1. `yarn lint` and `yarn coverage` pass.
2. Re-run `yarn test --json --outputFile=<path>`, extract and sort the `fullName`s for the mail service suites, and diff them against step 01's list. They must be identical.
3. `coverage/coverage-summary.json` still reports 100 / 100 / 100 for `mail/mail.service.ts`.
4. Run the final size scan from the repo root:
   ```
   find backend/src \( -name '*.spec.ts' -o -name '*.e2e-spec.ts' \) -size +12k
   ```
   It must print nothing. If it lists a file, open a follow-up issue for it rather than growing this PR.
5. Record in the PR description: the empty scan result, the test-name diff result, the coverage comparison, the new spec sizes, and the current sizes of the watch-list files (`todo/tests/todo.service.spec.ts`, `auth/tests/account.service.spec.ts`, `core/tests/jwt.guard.spec.ts`, `auth/tests/token.service.spec.ts`), with no action on them.

## Files to Change
- None. This step verifies and records results in the PR description.
