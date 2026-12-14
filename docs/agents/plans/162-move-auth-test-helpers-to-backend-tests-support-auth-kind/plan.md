# Plan: Move auth test helpers to backend/tests/support/auth/<kind>/

Issue: [162-move-auth-test-helpers-to-backend-tests-support-auth-kind.md](../../issues/162-move-auth-test-helpers-to-backend-tests-support-auth-kind.md)

## Overview
Move the 22 auth test helpers into `backend/tests/support/auth/<kind>/` (six kinds), rewrite every import of them, and document the Epic #161 test layout with `docs/agents/architecture/backend/testing.md` as the single source. Pure move: no renames, no behavioural change.

See [backend.md](backend.md) for the full plan.
