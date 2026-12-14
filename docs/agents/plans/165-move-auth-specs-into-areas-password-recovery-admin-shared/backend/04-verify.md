# Verify against the baseline

Through `docker-compose run --rm citadel_placeholder_tests yarn <script>`:

1. `yarn test --listTests` — same count; same basenames once directories are stripped.
2. `yarn test` — `Test Suites:` / `Tests:` identical to the baseline.
3. `yarn coverage` — `total` block of `coverage/coverage-summary.json` identical.
4. `yarn lint` — passes.
5. `yarn tsc --noEmit -p tsconfig.json` — no new error vs baseline; zero `TS2307` on a `./`/`../` specifier.
6. `git diff -M --stat main` — only the 22 renames (plus import-line edits) and `testing.md`.
7. `ls backend/tests/auth/{password-recovery,admin,shared}` — exactly 11 / 9 / 2 files; none of them left flat in `backend/tests/auth/`.

Integration specs are not required (nothing they import is touched).

## Files to Change
- none
