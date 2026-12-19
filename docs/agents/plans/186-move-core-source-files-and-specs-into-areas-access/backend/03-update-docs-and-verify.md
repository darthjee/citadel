# Update docs and verify

Point every doc reference at the new paths, then search again for each of the 8 filenames across the repository (excluding `docs/agents/issues/` and `docs/agents/plans/`) to confirm no old path remains. Links to the doc page `session-lookup-gate.md` are not references to the source file and stay as they are.

Finally run the commands under "CI Checks" in the index, and check that `git diff -M --stat origin/main` shows the 12 files as renames.

## Files to Change
- `docs/agents/architecture/backend/source-layout.md` — replace the 5 flat entries with an `access/` folder entry listing all 8 files, adding `current-user.decorator.ts`, `secret-keys.ts` and `session-lookup.ts`. Keep the note about core files moving later; #187 removes it
- `docs/agents/architecture/backend/guards.md` — `jwt.guard.ts`, `admin.guard.ts` and `admin-only.decorator.ts` paths
- `docs/agents/architecture/security/csrf.md`, `docs/agents/architecture/security/session-lookup-gate.md` — `jwt.guard.ts` path
- `docs/agents/environment-variables.md` — `secret-keys.ts` and `jwt.guard.ts` paths
- `docs/agents/modules/auth/admin-authorization.md` — `admin-only.decorator.ts` and `admin.guard.ts` paths
- `docs/agents/modules/auth/jwt-refresh-flow.md` — `secret-keys.ts` and `access-token-payload.ts` paths
- `docs/agents/modules/auth/session-lookup-gate.md` — `jwt.guard.ts` and `session-lookup.ts` paths
- `.claude/agents/backend.md` — in the sentence on module spec folders, add `cache/`, `origin/` and `access/` to the `core/` areas
