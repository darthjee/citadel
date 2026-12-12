# Backend Plan: Move backend tests from `backend/src/tests/` to `backend/tests/`

Main plan: [plan.md](plan.md)

## Shared contracts

- All backend test code (specs, `*.test-support.ts` / `*.e2e-test-support.ts`, `support/` modules, fixtures, `test-layout.spec.ts`) lives under `backend/tests/<module>/`; nothing remains under `backend/src/tests/`.
- `yarn build` output is unchanged (`dist/main.js`, no test files) — infra relies on this to drop `tests/` from the production image with `rm -rf tests`.

## Steps

- [01 — Move the files and fix imports](backend/01-move-files-and-fix-imports.md)
- [02 — Update Jest configs](backend/02-update-jest-configs.md)
- [03 — Update TypeScript and ESLint configs](backend/03-update-typescript-and-eslint.md)
- [04 — Update the layout guard](backend/04-update-layout-guard.md)
- [05 — Update docs](backend/05-update-docs.md)

## CI Checks

Run all through docker-compose (never on the host), e.g. `docker-compose run --rm citadel_placeholder_tests yarn <script>`:

- `backend`: `yarn coverage` (CI job: `backend_tests`) — same suite/test counts as `main`, and the totals in `coverage/coverage-summary.json` (lines/statements/functions/branches, total and covered) identical to `main`.
- `backend`: `yarn test:integration` (CI job: `backend_integration`).
- `backend`: `yarn lint` (CI job: `backend_checks`) — now lints `src` and `tests`.
- `backend`: `yarn build` — `dist/main.js` exists, no `dist/tests` and no spec/test-support files under `dist/`.

## Notes

- Capture the `main` baseline first (`yarn coverage` → copy `coverage/coverage-summary.json` and the suite/test counts) to compare after the move.
- `coverage/lcov.info` paths are written relative to `backend/` (`SF:src/...`) and should be unchanged; verify, since Codacy consumes them.
- Use `git mv` for the move so history is preserved.
