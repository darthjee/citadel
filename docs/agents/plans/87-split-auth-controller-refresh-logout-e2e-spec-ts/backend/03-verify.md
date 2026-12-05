# Verify
Prove that nothing was lost.

1. `docker-compose run citadel_placeholder_tests yarn lint` — must pass.
2. `docker-compose run citadel_placeholder_tests yarn coverage` — must pass.
3. Re-run `yarn test --json --outputFile=...` through docker-compose, extract and sort every `fullName`, and diff against `names-before.txt`. The lists must be identical (no consolidated duplicates in this issue).
4. Compare `coverage/coverage-summary.json` with the "before" copy / the #91 baseline: lines, branches and functions must not drop.
5. Check each new file is under 12 KB (`wc -c`).
6. Confirm `git grep refresh-logout` no longer matches outside the issue/plan docs.

## Files to Change
- None (verification only; fix any new file if a check fails).
