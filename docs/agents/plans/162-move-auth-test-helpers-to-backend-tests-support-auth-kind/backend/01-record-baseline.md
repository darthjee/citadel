# Record the baseline

On the branch **before any change** (equal to `main`), capture the reference results the final commit is compared against. Keep them outside the repo (e.g. the session scratchpad).

- `yarn test --listTests` → list of spec files (sort; keep basenames too).
- `yarn test` → the `Test Suites:` and `Tests:` summary lines.
- `yarn coverage` → copy `backend/coverage/coverage-summary.json` (the `total` block is what is compared).
- `yarn tsc --noEmit -p tsconfig.json` → every `error TS` line (expected: 13, none `TS2307` on a `./` or `../` specifier).

## Files to Change
- none
