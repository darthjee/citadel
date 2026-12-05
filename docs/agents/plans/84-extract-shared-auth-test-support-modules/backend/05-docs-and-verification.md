# Document the modules and verify nothing was lost

In `docs/agents/architecture/backend.md`, in the testing section that already describes `auth/tests/support/in-memory-repo.ts`, add the eight new support modules with a one-line purpose each. Note that `repoMock` now lives in `support/repo.ts`, and remove any mention of `repo-mock.test-support.ts`.

Verify:

1. **Test names.** Before any change (on the branch base), run `docker-compose run citadel_placeholder_tests yarn test --json --outputFile=<path>`. Collect every `testResults[].assertionResults[].fullName` and sort them. Repeat after the change. The two lists must be identical: this issue consolidates no tests. Put the result of the comparison in the PR description.
2. **Coverage.** Run `docker-compose run citadel_placeholder_tests yarn coverage`. Lines, branches and functions in `coverage/coverage-summary.json` must not drop below the baseline recorded by #83.
3. **Lint.** Run `docker-compose run citadel_placeholder_tests yarn lint`.
4. Confirm that `repo-mock.test-support.ts` no longer exists and that nothing still imports it.
5. Report the byte size of each touched spec (orientation only; target 12 KB).

## Files to Change
- `docs/agents/architecture/backend.md` — support-folder inventory
