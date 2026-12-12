# Update docs
Point every doc reference at the new location (`core/tests/…` → `tests/core/…`,
`backend/src/core/tests/…` → `backend/src/tests/core/…`). Afterwards,
`grep -rn "core/tests" docs .claude AGENTS.md` should only return the issue file for #143 and the
plan for #143.

## Files to Change
- `docs/agents/architecture/caching.md`: lines ~50 and ~176 (coverage spec paths)
- `docs/agents/architecture/owner-context.md`: lines ~70, ~214, ~226
- `docs/agents/architecture/backend/testing.md`: coverage specs bullet (~50–51)
- `docs/agents/architecture/backend/validation-and-route-ids.md`: ~40
- `docs/agents/architecture/backend/guards.md`: ~58
- `docs/agents/modules/todo.md`: ~163 (`KNOWN_CONTROLLERS` pointer)
- `docs/agents/modules/auth/organizations/testing.md`: ~7, ~17
- `docs/agents/folder-structure.md`: the `src/core/` row, which drops `tests/`
