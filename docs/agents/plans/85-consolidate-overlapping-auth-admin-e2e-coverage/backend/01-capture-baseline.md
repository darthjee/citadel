# Capture the before baseline
Before editing any spec, record the current test names so step 05 can diff against them. Run on the branch as it is:

```
docker-compose run citadel_placeholder_tests yarn test --json --outputFile=<path-inside-mounted-backend>/before.json
```

Extract every `testResults[].assertionResults[].fullName`, sort it, and keep the list outside the repo (or delete it before committing). The coverage baseline already exists, recorded by #83. Use that for the coverage comparison instead of re-recording.

## Files to Change
- None (a temporary artifact only; never commit it).
