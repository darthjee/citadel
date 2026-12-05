# Admin service builder

Create `support/admin-service.ts` exporting `AdminServiceHarness` and `buildAdminService(overrides?)`. The harness fields are:

- `userRepository`, a `RepoMock<User>` built with `repoMock<User>()`
- `authService: { assertAvailableForUpdate }`, resolving `undefined`
- `passwordResetService: { issueToken }`
- `mailService: { sendEmailTemplate }`
- `userUpdateService: { applyUserUpdate }`, resolving `undefined`
- `tokenService: { revokeUserTokens }`, resolving `undefined`

These match the `admin.service.spec.ts` `beforeEach` today. It constructs `AdminService` in the current argument order and returns `{ service, mocks }`.

`userUpdateService` **must** be overridable with a real instance. The concurrent-deny test builds `new UserUpdateService(userRepository as never)` on the *same* `userRepository` mock. It becomes:

```ts
({ service } = buildAdminService({ userRepository: mocks.userRepository, userUpdateService: new UserUpdateService(mocks.userRepository as never) }));
```

To allow that, type the harness field as `{ applyUserUpdate: jest.Mock } | UserUpdateService`, or cast inside the builder.

Rewire `admin.service.spec.ts` to use the builder in its `beforeEach`, and delete the hand-built `new AdminService(...)` calls. If step 01 didn't already remove the local `UserRepoMock`/`userRepoMock()`, remove them here.

## Files to Change
- `backend/src/auth/tests/support/admin-service.ts` — new
- `backend/src/auth/tests/admin.service.spec.ts` — use `buildAdminService`, including for the concurrent-deny override
