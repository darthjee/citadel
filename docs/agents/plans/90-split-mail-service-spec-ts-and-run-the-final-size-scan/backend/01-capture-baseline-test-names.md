# Capture the baseline test names
Before touching any file, run the suite with JSON output through docker-compose, e.g. `docker-compose run citadel_placeholder_tests yarn test --json --outputFile=/tmp/before.json` (any path you can read back works). Extract and sort every `fullName` from `testResults[].assertionResults[]` for the `mail.service` suite(s). Keep the sorted list outside the repo; it is the reference for step 05. Also confirm `coverage/coverage-summary.json` reports 100 / 100 / 100 for `mail/mail.service.ts`, matching PR #91.

## Files to Change
- None. This step only records the baseline.
