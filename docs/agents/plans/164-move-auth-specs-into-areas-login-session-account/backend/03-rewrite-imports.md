# Rewrite imports and fix lint order

In each of the 25 moved specs only, rewrite the relative import specifiers for the extra
directory level (covers `import`, `import type`, `jest.mock(...)` and any `require`/dynamic import
paths that use these prefixes):

- `'../../src/…'` → `'../../../src/…'`
- `'../support/auth/…'` → `'../../support/auth/…'`

Keep the explicit `.js` suffixes. Touch nothing else in the files.

Then run `docker-compose run --rm citadel_placeholder_tests yarn lint_fix`, because
`import/order` sorts parent/sibling specifiers alphabetically together and the rewritten paths
may reorder; confirm `yarn lint` passes and that `lint_fix` only reordered import lines in the
moved specs.

## Files to Change

- `backend/tests/auth/login/*.ts` — import-specifier rewrites (and lint reorder if any)
- `backend/tests/auth/session/*.ts` — import-specifier rewrites (and lint reorder if any)
- `backend/tests/auth/account/*.ts` — import-specifier rewrites (and lint reorder if any)
