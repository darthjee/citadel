# Plan: Consolidate overlapping auth/admin e2e coverage

Issue: [85-consolidate-overlapping-auth-admin-e2e-coverage.md](../../issues/85-consolidate-overlapping-auth-admin-e2e-coverage.md)

## Overview
This is a test-only refactor in `backend/src/auth/tests/`. A new `auth.controller.status.e2e-spec.ts` becomes the single owner of the `status.json` contract. The duplicate `X-Skip-Cache` status test is dropped. The review e2e's approve/deny access-control tests and its status-specific `search.json`/`edit.json` tests move into `admin.controller.e2e-spec.ts`. No production code changes.

See [backend.md](backend.md) for the full plan.
