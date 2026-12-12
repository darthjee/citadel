# Update comments and docs
Replace `auth/tests/` path references with `tests/auth/`:

- Comments inside moved files, e.g. `src/auth/tests/integration/token-rotation.integration-spec.ts` in `backend/src/tests/auth/support/in-memory-repo.ts` → `src/tests/auth/integration/token-rotation.integration-spec.ts`. **Do not** touch the upstream `citadel_placeholder` GitHub URL in `support/in-memory-session-lookup.ts`.
- Docs that point at `auth/tests/...`.
- Re-grep the repo (excluding `docs/agents/issues/` and `docs/agents/plans/`) for `auth/tests` and fix anything else found. Check `docs/agents/folder-structure.md` and drop any `tests/` mention from the `src/auth/` row, as #143 did for `src/core/`.

Then run the final checks: `yarn lint`, `yarn coverage` (suite/test counts and `coverage-summary.json` totals must match the step 01 baseline) and `yarn test:integration`, all via docker-compose.

## Files to Change
- `backend/src/tests/auth/support/in-memory-repo.ts` — path in comment.
- `docs/agents/architecture/backend/testing.md` — `auth/tests/` → `tests/auth/`.
- `docs/agents/architecture/owner-context.md` — `auth/tests/owner-scoped.e2e-spec.ts` → `tests/auth/owner-scoped.e2e-spec.ts`.
- `docs/agents/modules/auth/testing.md` — all `auth/tests/` paths.
- `docs/agents/modules/auth/organizations/testing.md` — all `auth/tests/` paths.
- `docs/agents/folder-structure.md` — only if the `src/auth/` row mentions `tests/`.
