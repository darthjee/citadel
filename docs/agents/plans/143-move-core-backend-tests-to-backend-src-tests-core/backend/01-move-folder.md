# Move the folder
Before moving anything, record the baseline on `main`: run `yarn coverage` through docker-compose
and note the suite count, test count and `coverage/coverage-summary.json` totals.

Then run `git mv backend/src/core/tests backend/src/tests/core` so history is kept. The inner
structure (`support/route-discovery.ts`, `console-spies.test-support.ts`) is preserved as is.

## Files to Change
- `backend/src/core/tests/**` → `backend/src/tests/core/**` (rename only)
