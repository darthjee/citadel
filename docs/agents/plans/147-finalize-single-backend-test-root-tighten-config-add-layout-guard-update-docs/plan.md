# Plan: Finalize single backend test root: tighten config, add layout guard, update docs

Issue: [147-finalize-single-backend-test-root-tighten-config-add-layout-guard-update-docs.md](../../issues/147-finalize-single-backend-test-root-tighten-config-add-layout-guard-update-docs.md)

## Overview

This is the last step of epic #140. Every backend test now lives under `backend/src/tests/<module>/`, so the config, the production Dockerfile and the docs move from tree-wide `tests` sweeps to the single `src/tests` root. A new layout guard spec stops tests from returning to module folders. The spec-name globs stay as a fallback, and Jest test discovery is unchanged.

**Prerequisite:** #145 (`auth`) and #146 (`todo`) must be merged into `main` first. Until then, `backend/src/auth/tests/` and `backend/src/todo/tests/` exist, and the guard spec would correctly fail. Before implementing, merge `origin/main` and confirm that `find backend/src -type d -name tests` prints only `backend/src/tests`.

## Agents involved

- [backend](backend.md)
- [infra](infra.md)

## Shared contracts

- **Single test root:** all backend test code (specs, `*.e2e-spec.ts`, `*.integration-spec.ts`, `*.test-support.ts`, `*.e2e-test-support.ts`, `support/` modules, fixtures) lives under `backend/src/tests/` and nowhere else under `backend/src`. The backend guard spec enforces this.
- **Production image:** after `yarn build`, the builder stage deletes exactly `src/tests` (relative to `/home/node/app`). No other `tests` folder is expected, so the tree-wide `find` is no longer needed.
