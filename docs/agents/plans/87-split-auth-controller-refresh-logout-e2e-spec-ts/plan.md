# Plan: Split auth.controller.refresh-logout.e2e-spec.ts

Issue: [87-split-auth-controller-refresh-logout-e2e-spec-ts.md](../../issues/87-split-auth-controller-refresh-logout-e2e-spec-ts.md)

## Overview
Dissolve `backend/src/auth/tests/auth.controller.refresh-logout.e2e-spec.ts` into three spec files (refresh, logout, account-state) without changing any test name, assertion or production code.

See [backend.md](backend.md) for the full plan.
