# Plan: Move `todo` backend tests to `backend/src/tests/todo/`

Issue: [146-move-todo-backend-tests-to-backend-src-tests-todo.md](../../issues/146-move-todo-backend-tests-to-backend-src-tests-todo.md)

## Overview
Pure move of `backend/src/todo/tests/` (14 files) to `backend/src/tests/todo/` with `git mv`, fixing
only the relative imports into `todo` source, plus the two docs that reference the old paths.

See [backend.md](backend.md) for the full plan.
