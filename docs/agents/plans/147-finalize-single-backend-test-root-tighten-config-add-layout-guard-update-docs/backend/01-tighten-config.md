# Tighten Jest and TS build config to the single root

Swap the tree-wide `tests`-folder globs for the single `src/tests` root. Keep the spec-name globs as a fallback.

- `backend/jest.config.mjs`, `collectCoverageFrom`: replace `'!**/tests/**'` with `'!tests/**'` (`rootDir` is `src`, so this means `src/tests/**`). Rewrite the comment above it to say that all test code (specs, `*.test-support.ts` / `*.e2e-test-support.ts` helpers, `support/` modules and fixtures) lives under `src/tests/`, which stays out of the coverage denominator. Drop the sentence "A production folder must therefore never be named `tests`." Keep `testRegex` and the `!**/*.spec.ts` / `!**/*.e2e-spec.ts` / `!**/*.integration-spec.ts` entries unchanged.
- `backend/tsconfig.build.json`: in `exclude`, replace `"src/**/tests/**"` with `"src/tests/**"`. Keep `"**/*.spec.ts"` and `"**/*.e2e-spec.ts"`.
- `backend/jest.integration.config.mjs`: no change (no `roots`). Check that it doesn't use `**/tests/**` anywhere. If it does, apply the same swap.

Verify that coverage totals in `coverage/coverage-summary.json` match `main` exactly. No production file sits under a folder named `tests`, so the denominator shouldn't change.

## Files to Change
- `backend/jest.config.mjs`: `collectCoverageFrom` `!**/tests/**` → `!tests/**`, plus the updated comment.
- `backend/tsconfig.build.json`: `src/**/tests/**` → `src/tests/**`.
