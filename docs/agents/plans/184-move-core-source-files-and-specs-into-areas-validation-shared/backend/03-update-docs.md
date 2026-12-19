# Update the docs

Point every doc reference at the new paths, and complete the file tree.

## Files to Change
- `docs/agents/architecture/backend/source-layout.md` — in the `core/` tree, add `validation/` and `shared/` entries in the same style as `errors/` and `logging/`, listing all 9 files with a short comment each. Remove the 4 old root entries (`strict-validation.pipe.ts`, `string-validators.ts`, `parse-id.ts`, `lazy-module-loader.service.ts`) and fix the closing branch character of the last remaining root entry.
- `docs/agents/architecture/backend/validation-and-route-ids.md` — `core/strict-validation.pipe.ts`, `tests/core/strict-validation.pipe.spec.ts`, `core/parse-id.ts`
- `docs/agents/architecture/modular-pattern.md` — `src/core/lazy-module-loader.service.ts`
- `docs/agents/modules/auth/organizations/routes.md` — `core/string-validators.ts`
- `docs/agents/modules/auth/organizations/testing.md` — `tests/core/string-validators.spec.ts`
- `docs/agents/modules/todo.md` — `core/string-validators.ts`
- `.claude/agents/backend.md` — `src/core/lazy-module-loader.service.ts`, and the two mentions of the existing core areas (`logging/` and `errors/`), which now include `validation/` and `shared/`
