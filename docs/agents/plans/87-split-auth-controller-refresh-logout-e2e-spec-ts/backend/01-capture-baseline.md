# Capture the baseline
Before touching any file, record what must be preserved: the sorted list of every test `fullName` and the coverage summary.

1. Run the whole backend suite through docker-compose with JSON output, e.g. `docker-compose run citadel_placeholder_tests yarn test --json --outputFile=/tmp/before.json` (use a path inside the mounted workdir that is git-ignored, or copy it out afterwards).
2. Extract every `fullName` from `testResults[].assertionResults[]`, sort, and keep as `names-before.txt` outside the repo tree (or in an ignored location).
3. Run `docker-compose run citadel_placeholder_tests yarn coverage` and keep a copy of `coverage/coverage-summary.json` as the "before" reference (also compare against the baseline recorded by #91).

## Files to Change
- None (only temporary, untracked artifacts).
