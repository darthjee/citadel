# Plan: Move auth integration specs to backend/tests/integration/auth/<area>/

Issue: [163-move-auth-integration-specs-to-backend-tests-integration-auth-area.md](../../issues/163-move-auth-integration-specs-to-backend-tests-integration-auth-area.md)

## Overview
Pure move of the 4 MySQL-backed auth specs from `backend/tests/auth/integration/` into `backend/tests/integration/auth/{session,organization,cleanup}/`, with relative import specifiers rewritten and the two references to the old paths updated. No config, CI or behavior change.

See [backend.md](backend.md) for the full plan.
