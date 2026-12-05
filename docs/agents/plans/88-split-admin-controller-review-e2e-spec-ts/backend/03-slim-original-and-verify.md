# Slim the original spec and verify

In `backend/src/auth/tests/admin.controller.e2e-spec.ts`:

- Remove the `POST /admin/users/search.json` block (lines 121–250).
- Replace the inline `when the caller is an admin` `beforeEach` body (register `darthjee`, register and promote `obi-wan`, log in) with a call to `adminWithTarget(ctx)`. Keep the `adminCookie`/`targetUserId` variables the remaining blocks use.
- Drop imports that become unused (for example `seedUser` if only search used it, or `registerUser` if `registerAndLogin` no longer needs it; check before removing). Lint must pass.
- Leave the access-control blocks and the `recovery-link.json` / `send-recovery-email.json` / `edit.json` blocks unchanged.

Verify, always through docker-compose:

1. Before any change, capture `docker-compose run citadel_placeholder_tests yarn test --json --outputFile=<path>` and extract the sorted `fullName`s from `testResults[].assertionResults[]`. Repeat after the change. The lists must be identical.
2. `docker-compose run citadel_placeholder_tests yarn coverage`: lines, branches and functions in `coverage/coverage-summary.json` for the source files under test must not drop below the #83 baseline.
3. `docker-compose run citadel_placeholder_tests yarn lint` passes.
4. `wc -c` on both e2e specs: each is ≤ 12 KB. Record the sizes in the PR description.

## Files to Change
- `backend/src/auth/tests/admin.controller.e2e-spec.ts`: remove the search block, use the new helper, prune unused imports.
