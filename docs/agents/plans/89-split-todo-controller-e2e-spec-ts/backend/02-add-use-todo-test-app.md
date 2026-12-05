# Add the useTodoTestApp helper and shared CONTEXTS

Add a new module, `backend/src/todo/tests/support/use-todo-test-app.ts`, that imports from both
`build-todo-test-app.js` and `owner-matrix.js` (explicit `.js` extensions):

```ts
export interface TodoTestContext {
  readonly app: INestApplication;
  readonly harness: TodoTestApp;
  readonly fixtures: OwnerFixtures;
}

// Must be called synchronously inside a `describe` body. Registers beforeAll/afterAll; nothing at import time.
export function useTodoTestApp(): TodoTestContext {
  let harness: TodoTestApp;
  let fixtures: OwnerFixtures;

  beforeAll(async () => {
    harness = await buildTodoTestApp();
    seedOrgRoles(harness.seedMembership);
    fixtures = await createOwnerFixtures(harness.app);
  }, TODO_SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await harness.app.close();
  });

  return {
    get app() { return harness.app; },
    get harness() { return harness; },
    get fixtures() { return fixtures; },
  };
}
```

Add `CONTEXTS` to `build-todo-test-app.ts`, because it depends only on `ALICE_ORG`. Keep its current
type and order: `[['personal', null], ['organization', ALICE_ORG]]`. Both the CRUD and the
cache-headers files use it.

Add JSDoc in the style of the existing support functions. Lint enforces JSDoc on exported functions
where configured.

## Files to Change

- `backend/src/todo/tests/support/use-todo-test-app.ts`: new; the `useTodoTestApp()` lifecycle
  helper and the `TodoTestContext` type.
- `backend/src/todo/tests/support/build-todo-test-app.ts`: export `CONTEXTS`.
