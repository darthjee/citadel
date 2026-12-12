# Update docs and agent instructions

Change every place that still describes per-module `tests/` folders to the single root `backend/src/tests/<module>/`.

- `.claude/agents/backend.md`
  - line ~17: `backend/src/*/tests/` → `backend/src/tests/` (`<module>/` subfolders mirror `src/`)
  - line ~56: "colocated `*.spec.ts`/`*.e2e-spec.ts` files and `src/**/tests/**`" → "`*.spec.ts`/`*.e2e-spec.ts` files and `src/tests/**`"
  - line ~138: "Spec files live in `src/<module>/tests/` (or `src/core/tests/`, `src/health/tests/` …)" → "Spec files live in `src/tests/<module>/` (e.g. `src/tests/auth/`, `src/tests/core/`), never inside a module folder or next to the source file. `src/tests/test-layout.spec.ts` enforces this."
- `docs/agents/folder-structure.md`: in the `backend/` table, add a row `src/tests/` with "All backend tests (Jest unit, e2e, integration specs plus support/fixtures), one `<module>/` subfolder per source module — enforced by `src/tests/test-layout.spec.ts`".
- `docs/agents/architecture/backend/testing.md`: rewrite the **Coverage scope** bullet. Test code lives under `src/tests/` and is excluded with `collectCoverageFrom`'s `'!tests/**'`. Drop "a production folder must never be named `tests`". Add a short **Layout guard** bullet describing `tests/test-layout.spec.ts`. Fix any other `<module>/tests` mention in the file.
- `docs/agents/architecture/backend/build-and-data-source.md`: `src/**/tests/**` → `src/tests/**`. Mention that the production Dockerfile also removes `src/tests`.
- `docs/agents/architecture/backend/source-layout.md`: in the tree, remove the per-module `└── tests/` entries (core, health, auth, mail, todo) and promote the previous sibling to `└──`. Add a top-level `tests/` entry under `src/`, e.g. `├── tests/  # all backend tests, mirroring src/ — tests/<module>/`.
- `docs/agents/architecture/modular-pattern.md` line ~50: replace the `tests/` bullet with a note that a module's specs live in `src/tests/<name>/`, not inside the module.
- `AGENTS.md` line ~88: drop `tests/` from the module folder list, and add "tests live under `backend/src/tests/<module>/`".
- Finally, grep for leftovers outside `docs/agents/issues/` and `docs/agents/plans/`:

  ```bash
  grep -rnE "src/(\*|\*\*|<module>|<name>|[a-z]+)/tests|\*\*/tests/\*\*|(auth|todo|core|mail|health|pidgey|database)/tests/" \
    --include=*.md --include=*.mjs --include=*.json --include=*.ts --include=Dockerfile . \
    | grep -v node_modules | grep -v -E "docs/agents/(issues|plans)/"
  ```

  Fix each hit. Paths that are already correct look like `tests/core/...` or `backend/src/tests/...`; for example, `owner-context.md`'s `todo/tests/...` references become `tests/todo/...`.

## Files to Change
- `.claude/agents/backend.md`: test location, build exclusion, Jest "Tests" section.
- `docs/agents/folder-structure.md`: new `src/tests/` row.
- `docs/agents/architecture/backend/testing.md`: coverage scope plus layout guard.
- `docs/agents/architecture/backend/build-and-data-source.md`: build exclusion.
- `docs/agents/architecture/backend/source-layout.md`: tree.
- `docs/agents/architecture/modular-pattern.md`: module shape.
- `AGENTS.md`: module structure line.
- `docs/agents/architecture/owner-context.md`: only if #145/#146 left stale `todo/tests` / `auth/tests` references.
