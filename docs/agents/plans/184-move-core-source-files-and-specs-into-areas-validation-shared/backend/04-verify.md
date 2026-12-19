# Verify

1. Search the repository (excluding this plan and the issue file) for each of the 9 filenames and confirm that none is cited or imported directly under `core/`, in `src/`, `tests/`, docs or configuration.
2. Confirm that `git diff -M --stat origin/main` shows all 18 files as renames, and the 9 source files with no content change.
3. Run through `docker-compose run --rm citadel_placeholder_tests`: `yarn build`, `yarn lint`, `yarn test`, `yarn test:integration`. All must pass, with the same suite and test counts as noted in step 1.

## Files to Change
- None, unless the checks find a missed reference.
