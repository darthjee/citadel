# Capture the before-state

Before touching any file, record what step 05 compares against. Use the unchanged code on this
branch, which is `origin/main` plus the docs commits.

1. Test names: `docker-compose run citadel_placeholder_tests yarn test --json --outputFile=<path>`.
   Extract every `testResults[].assertionResults[].fullName` whose test file is
   `todo.controller.e2e-spec.ts`, and also the full sorted list for the whole suite. Save both as
   sorted text files in a scratch location outside the repo, or under a git-ignored path. Do not
   commit them.
2. Coverage: `docker-compose run citadel_placeholder_tests yarn coverage`. Save the
   `coverage/coverage-summary.json` entry for `src/todo/todo.controller.ts` (lines, branches,
   functions, statements).

## Files to Change

- None. This step is capture only.
