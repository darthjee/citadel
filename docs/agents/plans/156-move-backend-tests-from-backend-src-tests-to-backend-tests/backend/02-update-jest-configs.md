# Update Jest configs

In `backend/jest.config.mjs`:

- `rootDir: '.'` (the `backend/` folder) and `roots: ['<rootDir>/src', '<rootDir>/tests']`. `src` must stay in `roots` so files that no test imports are still reported by coverage.
- Prefix every `collectCoverageFrom` glob with `src/`: `'src/**/*.(t|j)s'`, `'!src/**/*.spec.ts'`, `'!src/**/*.e2e-spec.ts'`, `'!src/**/*.integration-spec.ts'`, `'!src/main.ts'`, `'!src/app.module.ts'`, `'!src/mail/mail.module.ts'`, `'!src/database/**'`. Drop `'!tests/**'` (coverage is now scoped to `src/` by the glob itself); keep the spec-pattern exclusions as a cheap safety net or drop them if the layout guard makes them redundant — either way the coverage totals must match `main`.
- `coverageDirectory: 'coverage'` (was `'../coverage'` relative to `src`; output stays at `backend/coverage/`).
- `testRegex`, `transform`, `transformIgnorePatterns`, `moduleNameMapper` and `coverageReporters` are unchanged.
- Update the comments that mention `src/tests/`.

In `backend/jest.integration.config.mjs`: it spreads the base config, so only its comment (`src/tests/database/integration/test-data-source.ts` → `tests/database/integration/test-data-source.ts`) changes. Confirm `test:integration` still picks up every `*.integration-spec.ts`.

## Files to Change

- `backend/jest.config.mjs` — `rootDir`, `roots`, `collectCoverageFrom`, `coverageDirectory`, comments.
- `backend/jest.integration.config.mjs` — comment path.
