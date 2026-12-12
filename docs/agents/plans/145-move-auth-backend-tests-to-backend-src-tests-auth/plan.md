# Plan: Move `auth` backend tests to `backend/src/tests/auth/`

Issue: [145-move-auth-backend-tests-to-backend-src-tests-auth.md](../../issues/145-move-auth-backend-tests-to-backend-src-tests-auth.md)

## Overview
Pure `git mv` of `backend/src/auth/tests/` to `backend/src/tests/auth/`, plus relative-import rewrites in the moved files and in the two `todo` consumers, and doc path updates. No config or production code change. Owned entirely by the backend agent.

See [backend.md](backend.md) for the full plan.
