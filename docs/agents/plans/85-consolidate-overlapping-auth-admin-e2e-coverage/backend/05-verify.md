# Verify names, coverage, lint and sizes
1. Run `docker-compose run citadel_placeholder_tests yarn coverage` and `docker-compose run citadel_placeholder_tests yarn lint`. Both must pass.
2. Re-run `yarn test --json --outputFile=...` (through docker-compose), extract and sort the `fullName`s, and diff them against step 01. The only differences allowed are:
   - removed: `AuthController (e2e) status check sets the X-Skip-Cache header`, plus any literal duplicate dropped in step 04;
   - renamed: the moved admin tests. Record an old → new mapping for each, e.g. `AdminController review (e2e) access control rejects an anonymous approve.json with 401` → `AdminController (e2e) when the caller is unauthenticated rejects approve.json with 401`, and `AdminController review (e2e) POST /admin/users/search.json ANDs q with status` → `AdminController (e2e) when the caller is an admin POST /admin/users/search.json by status ANDs q with status`.
3. Compare `coverage/coverage-summary.json` against the #83 baseline. Lines, branches and functions of the source files under test must not drop.
4. Check file sizes. `admin.controller.e2e-spec.ts` may land slightly above 12 KB (accepted). Every other touched spec must stay at or below 12 KB.
5. Put the removed-duplicates list, the rename mapping and the final sizes in the PR description. Delete temporary JSON outputs and never commit them.

## Files to Change
- None (verification only).
