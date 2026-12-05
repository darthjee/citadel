# Plan: Split todo.controller.e2e-spec.ts

Issue: [89-split-todo-controller-e2e-spec-ts.md](../../issues/89-split-todo-controller-e2e-spec-ts.md)

## Overview

Replace `backend/src/todo/tests/todo.controller.e2e-spec.ts` (16 KB) with seven behaviour-focused
`todo.controller.<behaviour>.e2e-spec.ts` files. The shared app/roles/fixtures setup moves into a new
`useTodoTestApp()` lifecycle helper in the existing `todo/tests/support/` folder, and that folder
gets an entry in the support inventory of `docs/agents/architecture/backend.md`. Test-only change:
every full test name is kept verbatim and the coverage of `todo.controller.ts` must not drop.

See [backend.md](backend.md) for the full plan.
