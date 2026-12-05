# Document the todo support modules

In the testing section of `docs/agents/architecture/backend.md`, add a **Shared todo test modules**
(`todo/tests/support/`) bullet right after the **Shared auth test modules** bullet, in the same
style. It says that none of these modules registers jest hooks at import time, except
`useTodoTestApp()`, which is called synchronously inside a `describe` body. It lists:

- `build-todo-test-app.ts`: `buildTodoTestApp()` (the auth harness plus `TodoModule` over in-memory
  list/item repos, logged-in users and the two orgs), the user/org constants, `CONTEXTS`, `base`,
  `send`, `createList`, `createItem` and `TODO_SETUP_TIMEOUT_MS`.
- `owner-matrix.ts`: the uniform 404/403 bodies, `ORG_MEMBERS`/`seedOrgRoles`,
  `createOwnerFixtures` and the `NOT_FOUND_CASES`/`ITEM_NOT_FOUND_CASES` matrices.
- `use-todo-test-app.ts`: `useTodoTestApp()`, the per-file `beforeAll`/`afterAll` lifecycle (app,
  org roles, owner fixtures), exposed through lazy getters.

## Files to Change

- `docs/agents/architecture/backend.md`: add the todo support inventory entry.
