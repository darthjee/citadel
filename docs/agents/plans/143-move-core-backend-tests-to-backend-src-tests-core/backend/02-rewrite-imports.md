# Rewrite imports and the route-discovery comment
Every moved file is now one directory deeper and outside `core/`, so relative imports into
production code change as follows:
- In `tests/core/*.ts`: `../<file>.js` (a `core/` file) → `../../core/<file>.js`. Imports that
  already go through `../../` (e.g. `../../app.module.js`, `../../auth/…`) stay unchanged:
  `../../` resolves to `src/` from both `src/core/tests/` and `src/tests/core/`.
- In `tests/core/support/route-discovery.ts`: `../../<file>.js` (a `core/` file) →
  `../../../core/<file>.js`.
- Imports between moved files (`./console-spies.test-support.js`, `./support/route-discovery.js`)
  are unchanged.
- `jest.mock(...)` / `jest.requireActual(...)` paths need the same rewrite as imports.

Leave `SRC_ROOT` in `route-discovery.ts` untouched (still `src/`). Update its header comment from
"coverage specs in `core/tests/`" to "coverage specs in `tests/core/`".

Then run `yarn lint` and `yarn coverage` via docker-compose. Suite and test counts and coverage
totals must match the baseline, and every `*.coverage.spec.ts` must still pass with the same
`KNOWN_CONTROLLERS`.

## Files to Change
- `backend/src/tests/core/*.spec.ts`, `*.e2e-spec.ts`, `console-spies.test-support.ts`: relative import and `jest.mock` paths
- `backend/src/tests/core/support/route-discovery.ts`: import paths and header comment
