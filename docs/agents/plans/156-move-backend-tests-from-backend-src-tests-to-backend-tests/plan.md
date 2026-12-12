# Plan: Move backend tests from `backend/src/tests/` to `backend/tests/`

Issue: [156-move-backend-tests-from-backend-src-tests-to-backend-tests.md](../../issues/156-move-backend-tests-from-backend-src-tests-to-backend-tests.md)

## Overview

Move the single backend test root from `backend/src/tests/` to `backend/tests/` (keeping the `<module>/` structure, via `git mv`), and repoint Jest, TypeScript, ESLint, the layout guard, test imports and docs at the new root. Infra makes the one Dockerfile change so test code stays out of the production image. No runtime behavior changes.

## Agents involved

- [backend](backend.md)
- [infra](infra.md)

## Shared contracts

- **Test root path**: after this change, all backend test code lives at `backend/tests/` (relative to the image's app dir: `/home/node/app/tests`). Nothing remains under `backend/src/tests/`.
- **Build output unchanged**: `yarn build` (`nest build` with `tsconfig.build.json`, `rootDir: ./src`) still emits `dist/main.js` and compiles nothing from `tests/`. The production image therefore needs `tests/` removed after build: `RUN rm -rf tests` replaces `RUN rm -rf src/tests`.
- Both agents' changes land in the same PR; the Dockerfile change is only correct once the move is done (and vice versa, the old `rm -rf src/tests` would silently leave `tests/` in the image).
