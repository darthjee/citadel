# Backend Plan: Finalize single backend test root: tighten config, add layout guard, update docs

Main plan: [plan.md](plan.md)

## Shared contracts

- All backend test code lives under `backend/src/tests/` only. This agent adds the guard spec that enforces it.
- Infra changes the production Dockerfile to `rm -rf src/tests`. Nothing here depends on that change.

## Steps

- [01 — Tighten Jest and TS build config to the single root](backend/01-tighten-config.md)
- [02 — Add the backend test layout guard spec](backend/02-layout-guard-spec.md)
- [03 — Update docs and agent instructions](backend/03-update-docs.md)

## CI Checks

Always run these through docker-compose, never on the host:

- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn coverage` (CI job: `backend_tests`). Compare the suite and test counts, and `coverage/coverage-summary.json` totals, with `main`. Expect the same totals, plus the guard suite.
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn build`, then confirm `dist/` has no test output (no `dist/tests`, no `*.spec.js`).

## Notes

- Requires #145 and #146 merged first (see [plan.md](plan.md)).
- Per the issue discussion, **keep** the spec-name globs: `**/*.spec.ts` and `**/*.e2e-spec.ts` in `tsconfig.build.json`, and `!**/*.spec.ts`, `!**/*.e2e-spec.ts` and `!**/*.integration-spec.ts` in `collectCoverageFrom`. **Do not** add a `roots` restriction to `jest.config.mjs` / `jest.integration.config.mjs`.
- `docs/agents/architecture/owner-context.md` (lines ~253–254) still names `todo/tests/...` / `auth/tests/...`. #145 and #146 should update these. If they are still there after the merge, fix them in step 03.
