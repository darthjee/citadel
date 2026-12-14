# Record the baseline on main

Before moving anything, on a checkout of `main` (or the branch before its first move commit), run inside `backend/` via `docker-compose run --rm citadel_placeholder_tests …` and save the outputs to a scratch location (not the repo):

- `yarn test --listTests` — count and the set of basenames;
- `yarn test` — the `Test Suites:` / `Tests:` summary lines;
- `yarn coverage` — the `total` block of `coverage/coverage-summary.json`;
- `yarn tsc --noEmit -p tsconfig.json` — the error list (13 expected).

## Files to Change
- none
