# Plan: Move auth specs into areas: password-recovery, admin, shared

Issue: [165-move-auth-specs-into-areas-password-recovery-admin-shared.md](../../issues/165-move-auth-specs-into-areas-password-recovery-admin-shared.md)

## Overview
Last area move of Epic #161: move 22 flat specs from `backend/tests/auth/` into `password-recovery/`, `admin/` and `shared/`, rewriting only their relative import specifiers and the three `admin` path references in `docs/agents/modules/auth/testing.md`. Pure move, verified against a `main` baseline.

See [backend.md](backend.md) for the full plan.
