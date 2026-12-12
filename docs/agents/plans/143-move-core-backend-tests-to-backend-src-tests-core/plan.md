# Plan: Move `core` backend tests to `backend/src/tests/core/`

Issue: [143-move-core-backend-tests-to-backend-src-tests-core.md](../../issues/143-move-core-backend-tests-to-backend-src-tests-core.md)

## Overview
Pure relocation of `backend/src/core/tests/` (38 files) to `backend/src/tests/core/` via `git mv`,
rewriting relative imports and updating every doc pointer. No production code or config change.

See [backend.md](backend.md) for the full plan.
