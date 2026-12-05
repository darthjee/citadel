# Verify names, coverage, lint and size
Run everything through docker-compose:

1. `docker-compose run citadel_placeholder_tests yarn lint` — must pass, including on the new support module.
2. `docker-compose run citadel_placeholder_tests yarn test --json --outputFile=<path>` and extract the sorted `fullName` list for the new files. It must be identical to `names-before.txt` from step 01. List any consolidated duplicate in the PR description (none is planned).
3. `docker-compose run citadel_placeholder_tests yarn coverage` — lines, branches and functions of `auth.service.ts`, `admin.service.ts` and `password-reset.service.ts` must not drop below the baseline.
4. Confirm none of the new specs exceeds 12 KB (`ls -l backend/src/auth/tests/*.service.*.spec.ts`) and that the three original specs no longer exist.

## Files to Change
- none (verification only)
