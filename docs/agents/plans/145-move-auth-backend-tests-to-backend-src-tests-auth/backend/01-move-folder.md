# Move the folder
Run `yarn coverage` (via docker-compose) first and record the test-suite/test counts and the `coverage/coverage-summary.json` totals as the baseline.

Then `git mv backend/src/auth/tests backend/src/tests/auth` and commit it alone (a pure rename, no content changes), so git history follows every file.

## Files to Change
- `backend/src/auth/tests/**` → `backend/src/tests/auth/**` — renamed, same inner structure (`support/`, `integration/`).
