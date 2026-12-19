# Update docs and verify

Point the docs at the new paths and remove the notes about core files moving later. Then:

1. Search again for each of the 8 source filenames, the 9 spec filenames and `app.module.spec.ts` across the repository (excluding `docs/agents/issues/` and `docs/agents/plans/`). No old path may remain. Links to the doc page `owner-context.md` are not references to the source file and stay as they are.
2. Check that no doc, comment or configuration file cites any core file by a path without its area.
3. Check that `backend/src/core/` and `backend/tests/core/` hold no files in their root, only `access/`, `owner/`, `cache/`, `logging/`, `errors/`, `validation/`, `origin/` and `shared/`.
4. Run the commands under "CI Checks" in the index, and check that `git diff -M --stat origin/main` shows the 18 files as renames.

`docs/agents/architecture/caching.md` and `docs/agents/modules/todo.md` cite the specs by filename only and need no change. The `tests/core/**/*.coverage.spec.ts` globs still match. The notes about auth files and specs moving later are out of scope.

## Files to Change
- `docs/agents/architecture/owner-context.md` — "All in `backend/src/core/`" becomes `backend/src/core/owner/`; `tests/core/app.module.spec.ts` becomes `tests/app.module.spec.ts`
- `docs/agents/architecture/backend/guards.md` — `owner-context.guard.ts`, `organization-membership-lookup.ts` and `app.module.spec.ts` paths
- `docs/agents/architecture/backend/source-layout.md` — group the 8 flat entries under an `owner/` folder entry; remove the bullet saying the core files not yet in an area move in follow-up issues (keep the sentence about auth files, dropping a "too" that no longer refers to anything)
- `docs/agents/architecture/backend/testing.md` — remove the clause saying core specs not yet moved stay flat in `backend/tests/core/`
- `.claude/agents/backend.md` — in the sentence on module spec folders, add `owner/` to the `core/` areas (#186 adds the others)
