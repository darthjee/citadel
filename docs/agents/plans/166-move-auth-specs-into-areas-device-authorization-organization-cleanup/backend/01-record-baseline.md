# Record the baseline on main

Before moving anything, record the baseline outputs on `main` (or on `issue-166` before step 02, which matches `main` for code) through Docker Compose, and keep them outside the repo:

- `docker-compose run --rm citadel_placeholder_tests yarn test --listTests`: the count, and the sorted basenames.
- `docker-compose run --rm citadel_placeholder_tests yarn test`: the `Test Suites:` / `Tests:` summary lines.
- `docker-compose run --rm citadel_placeholder_tests yarn coverage`: the `total` block of `backend/coverage/coverage-summary.json`.
- `docker-compose run --rm citadel_placeholder_tests yarn tsc --noEmit -p tsconfig.json`: the error list (13 pre-existing errors expected).

## Files to Change

- None (baseline only).
