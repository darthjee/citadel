# Capture the baseline
Before touching any spec, record the test names and coverage that the split must preserve. Do this on the unmodified tree.

1. `docker-compose run citadel_placeholder_tests yarn test --json --outputFile=<path-outside-the-repo-or-gitignored>` then extract every `fullName` from `testResults[].assertionResults[]` for the three target files and keep the sorted list as `names-before.txt`.
2. `docker-compose run citadel_placeholder_tests yarn coverage` and keep the line, branch and function figures of `auth.service.ts`, `admin.service.ts` and `password-reset.service.ts` from `coverage/coverage-summary.json`. Cross-check them against the baseline recorded by the coverage-baseline sub-issue of #78.

Keep both artefacts out of the commit.

## Files to Change
- none (reference artefacts only, not committed)
