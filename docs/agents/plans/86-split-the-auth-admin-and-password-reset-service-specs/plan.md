# Plan: Split the auth, admin and password-reset service specs

Issue: [86-split-the-auth-admin-and-password-reset-service-specs.md](../../issues/86-split-the-auth-admin-and-password-reset-service-specs.md)

## Overview
Replace `auth.service.spec.ts`, `admin.service.spec.ts` and `password-reset.service.spec.ts` (all in `backend/src/auth/tests/`) with one spec per public method. The work is test-only and sits entirely under `backend/`.

See [backend.md](backend.md) for the full plan.
