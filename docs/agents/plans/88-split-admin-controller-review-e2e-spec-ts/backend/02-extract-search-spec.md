# Extract the search.json spec

Create `backend/src/auth/tests/admin.controller.search.e2e-spec.ts`:

```ts
describe('AdminController (e2e)', () => {
  const ctx = useTestApp({ adminGuard: true, registerDefaultUser: false });

  describe('when the caller is an admin', () => {
    let adminCookie: string;      // or a non-shadowing name, see below
    let targetUserId: number;

    beforeEach(async () => {
      ({ adminCookie, targetUserId } = await adminWithTarget(ctx));
    });

    describe('POST /admin/users/search.json', () => {
      // moved verbatim from admin.controller.e2e-spec.ts lines 121-250
    });
  });
});
```

- Move the whole `POST /admin/users/search.json` block in unchanged: every `describe`/`it` title, assertion and nested `beforeEach`.
- Import only what the block uses (`request` from `supertest`, `useTestApp` from `./auth.controller.e2e-test-support.js`, `adminWithTarget` and `seedUser` from `./support/admin-review.js`, `UserStatus`, plus `expectErrorBody`/`expectValidationErrorBody`/`ErrorCodes` only if the block uses them). Use explicit `.js` extensions.
- Avoid a local variable shadowing an imported helper of the same name. If `adminCookie` (the helper) is not imported here, the local `adminCookie` is fine. Otherwise rename the local.

## Files to Change
- `backend/src/auth/tests/admin.controller.search.e2e-spec.ts`: new file holding the moved search block.
