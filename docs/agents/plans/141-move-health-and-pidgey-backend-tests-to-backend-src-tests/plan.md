# Plan: Move `health` and `pidgey` backend tests to `backend/src/tests/`

Issue: [141-move-health-and-pidgey-backend-tests-to-backend-src-tests.md](../../issues/141-move-health-and-pidgey-backend-tests-to-backend-src-tests.md)

## Overview

Pilot move of epic #140: relocate the six `health` and `pidgey` specs from
`backend/src/<module>/tests/` to `backend/src/tests/<module>/` with `git mv`, rewrite their
same-module imports, and update the one doc path that points at a moved spec. Backend-only.

See [backend.md](backend.md) for the full plan.
