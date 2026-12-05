# Verify names, coverage, lint and sizes

Run through docker-compose only:

1. `docker-compose run citadel_placeholder_tests yarn coverage`: all green.
2. `docker-compose run citadel_placeholder_tests yarn lint`: clean.
3. Test names: rerun `yarn test --json --outputFile=<path>` and extract the sorted `fullName`
   list. It must be identical to step 01's whole-suite list. Also check that the union of the
   seven new files' names equals step 01's `todo.controller.e2e-spec.ts` list. Nothing was
   consolidated, so expect zero differences.
4. Coverage: the `src/todo/todo.controller.ts` entry in `coverage/coverage-summary.json` has
   lines, branches and functions greater than or equal to step 01's values.
5. Sizes: `wc -c backend/src/todo/tests/todo.controller.*.e2e-spec.ts`, with every file under
   12288 bytes.

Report the name-diff result (empty), the before/after coverage numbers and the file sizes in the PR
description.

## Files to Change

- None. This step is verification only.
