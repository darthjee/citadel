# Update TypeScript and ESLint configs

TypeScript:

- `backend/tsconfig.json` (editor / ts-node): remove `"rootDir": "./src"` and set `"include": ["src/**/*.ts", "tests/**/*.ts"]`, so the editor resolves the moved tests.
- `backend/tsconfig.build.json` (`nest build`): add `"compilerOptions": { "rootDir": "./src" }`, set `"include": ["src/**/*.ts"]`, and drop the now-meaningless `"src/tests/**"` exclude (keep `**/*.spec.ts` / `**/*.e2e-spec.ts` excludes as a safety net). `dist/main.js` must stay at the same place — `package.json` `main`, `yarn server` and the production entrypoint depend on it.
- Do not add a separate `tsconfig.spec.json`.
- Make sure `migration:run` / `migration:revert` (`typeorm-ts-node-esm ... src/database/data-source.ts`) still work with the changed base tsconfig (run `yarn migration:run` against the dev DB through docker-compose, or at least confirm ts-node does not complain about `rootDir`).

ESLint (`backend/package.json`):

- `"lint": "eslint src tests"` and `"lint_fix": "eslint src tests --fix"`.
- `eslint.config.mjs` scopes rules by file name (`**/*.ts`, `**/*.spec.ts`, `**/*.e2e-spec.ts`, `**/*.integration-spec.ts`), so no change is expected; confirm `*.test-support.ts` and `support/` files under `tests/` get the same rule set they got under `src/tests/` (no new lint errors, no newly-ignored files).

## Files to Change

- `backend/tsconfig.json` — `include` adds `tests/**/*.ts`; `rootDir` removed.
- `backend/tsconfig.build.json` — `rootDir: ./src`, `include: src/**/*.ts`, drop `src/tests/**` exclude.
- `backend/package.json` — `lint` / `lint_fix` scripts.
