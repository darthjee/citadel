# Record the baseline on main

Before moving anything, capture the reference results from the unchanged tree (for example by
stashing nothing and running on a checkout of `origin/main`, or on the branch before the first
`git mv`). All commands run through Docker Compose:
`docker-compose run --rm citadel_placeholder_tests yarn <script>`.

Record, into scratch files outside the repo:

1. `yarn test --listTests` — the list of spec paths; keep the count and the sorted set of
   basenames.
2. `yarn test` — the `Test Suites:` and `Tests:` summary lines.
3. `yarn coverage` — the `total` block of `coverage/coverage-summary.json`.
4. `yarn tsc --noEmit -p tsconfig.json` — the full error list (13 expected).

## Files to Change

- None (read-only baseline).
