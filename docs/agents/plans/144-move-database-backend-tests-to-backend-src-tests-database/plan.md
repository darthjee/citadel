# Plan: Move `database` backend tests to `backend/src/tests/database/`

Issue: [144-move-database-backend-tests-to-backend-src-tests-database.md](../../issues/144-move-database-backend-tests-to-backend-src-tests-database.md)

## Overview
Pure `git mv` of `backend/src/database/tests/` to `backend/src/tests/database/` (part of epic #140),
with relative-import rewrites in the moved files, the `test-data-source.js` import fix in the four
`auth` integration specs, and doc/comment path updates. No config or production code change.

See [backend.md](backend.md) for the full plan.
