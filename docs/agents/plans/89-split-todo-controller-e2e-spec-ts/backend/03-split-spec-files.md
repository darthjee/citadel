# Split the spec into seven files

Create the files below in `backend/src/todo/tests/`. Then delete `todo.controller.e2e-spec.ts`
(`git rm`). Every file:

- wraps everything in `describe('TodoController (e2e)', () => { ... })`;
- calls `const ctx = useTodoTestApp();` synchronously as the first statement of that wrapper;
- reads `ctx.app`, `ctx.harness` and `ctx.fixtures` lazily, inside `it`/hook bodies only, never at
  describe-definition time. Matrix callbacks such as `listId(fixtures)` already run inside tests;
  pass `ctx.fixtures` there;
- moves its block(s) verbatim: same titles, same `describe.each`/`it.each` tables, same assertions,
  in the same order;
- imports only what it uses, with explicit `.js` extensions.

| File | Block(s) moved | Local-only constants/helpers |
|---|---|---|
| `todo.controller.crud.e2e-spec.ts` | `describe.each(CONTEXTS)('CRUD in the %s context')` | `LIST_KEYS`, `SUMMARY_KEYS`, `DETAIL_KEYS`, `ITEM_KEYS`, `ISO_TIMESTAMP`, `keysOf`, `expectNoOwnerKeys` |
| `todo.controller.owner-isolation.e2e-spec.ts` | `owner isolation` | none |
| `todo.controller.not-found.e2e-spec.ts` | `the uniform 404 on lists`, then `the uniform 404 on items`, both whole and in this order | none |
| `todo.controller.delete-list.e2e-spec.ts` | `deleting a list` | none |
| `todo.controller.validation.e2e-spec.ts` | `validation`, including its own nested `beforeAll` | none |
| `todo.controller.cache-headers.e2e-spec.ts` | `cache headers` | none |
| `todo.controller.roles.e2e-spec.ts` | `roles (security review)` | none |

Notes:

- The "leaves another owner's list untouched" and "leaves the items untouched" tests depend on the
  earlier tests of their block, against the same app. Keeping each 404 block whole in one file
  preserves that.
- Keep `expectValidationErrorBody` imported from `../../auth/tests/support/error-body.js`.
- If a constant now in a single file later proves to have a second user, move it to support. Do not
  move it speculatively.
- Every resulting file must stay under 12 KB. The CRUD file is the largest, at about 5 KB.

## Files to Change

- `backend/src/todo/tests/todo.controller.e2e-spec.ts`: deleted.
- `backend/src/todo/tests/todo.controller.crud.e2e-spec.ts`: new.
- `backend/src/todo/tests/todo.controller.owner-isolation.e2e-spec.ts`: new.
- `backend/src/todo/tests/todo.controller.not-found.e2e-spec.ts`: new.
- `backend/src/todo/tests/todo.controller.delete-list.e2e-spec.ts`: new.
- `backend/src/todo/tests/todo.controller.validation.e2e-spec.ts`: new.
- `backend/src/todo/tests/todo.controller.cache-headers.e2e-spec.ts`: new.
- `backend/src/todo/tests/todo.controller.roles.e2e-spec.ts`: new.
