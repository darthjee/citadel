# Plan: Split admin.controller.e2e-spec.ts

Issue: [88-split-admin-controller-review-e2e-spec-ts.md](../../issues/88-split-admin-controller-review-e2e-spec-ts.md)

## Overview
Move the `POST /admin/users/search.json` block out of `backend/src/auth/tests/admin.controller.e2e-spec.ts` (13523 bytes) into a new `admin.controller.search.e2e-spec.ts`. That brings the original down to about 9 KB. The admin-plus-target `beforeEach` arrangement both files need is extracted into a support helper instead of being copied. `admin.controller.review.e2e-spec.ts` (8192 bytes) is not touched. This is test-only, backend-scoped work.

See [backend.md](backend.md) for the full plan.
