# Issue: Extract shared auth test support modules

## Description

Part of Epic #78 (reduce the size of backend spec files). Blocked by #83 (exclude `tests/` from backend coverage and record the baseline). Blocks #86 (service-spec split), #87 (refresh-logout e2e split) and #88 (admin review e2e split).

This issue only extracts shared modules: **no test moves between files and no `it` is renamed.** The existing specs are rewired to import the new modules, so the later splits become pure moves.

## Problem

Setup in the auth specs is duplicated instead of shared:

- `backend/src/auth/tests/admin.service.spec.ts` declares its own `type UserRepoMock` and `function userRepoMock()` with `find`/`findOneBy`/`update`. Meanwhile `backend/src/auth/tests/repo-mock.test-support.ts` exports `repoMock<T>()` with `findOne`/`findOneBy`/`create`/`save`/`update` and no `find`. That is two helpers for one job, and they disagree on their surface.
- `repo-mock.test-support.ts` is a generic helper that lives outside `auth/tests/support/`, the folder documented in `docs/agents/architecture/backend.md`. Suite-specific harnesses (`auth.controller.e2e-test-support.ts`, `authorization-request.service.test-support.ts`, `organization.controller.e2e-test-support.ts`, `owner-scoped.e2e-test-support.ts`) also sit outside `support/`. They are out of scope here and stay where they are.
- `auth.service.spec.ts` builds a large file-level harness: `userRepository`, `refreshTokenRepository`, a five-method `tokenService`, `eventEmitter`, `passwordResetService`, `userApprovalConfig`, `buildService()`, `activeToken`, `stubExpiredRefreshToken()` and `stubRevokedRefreshToken()`. The split files in #86 will need it shared.
- `admin.controller.review.e2e-spec.ts` has local helpers (`seedUser`, `getProtected`, `tokenRowsOf`, `loginTwiceAndLogoutOnce`, `expectRevokedForDeny`) and a `beforeEach` that registers `obi-wan`, promotes it to admin, logs in and seeds three users.
- `auth.controller.refresh-logout.e2e-spec.ts` declares `refresh()` twice: in `session-wide logout` it returns `Promise<request.Response>`, and in `by account status` it returns `request.Test`. Its top-level `rowOf()` overlaps `activeRowsOf()` (local to `session-wide logout`), and both overlap the review spec's `tokenRowsOf()`. All three read `ctx.refreshTokenRepo.rows`.

## Expected Behavior

- `support/repo.ts`, `auth-service.ts`, `admin-service.ts`, `auth-fixtures.ts`, `expectations.ts`, `token-rows.ts`, `session-requests.ts` and `admin-review.ts` exist. `repo-mock.test-support.ts` no longer exists.
- No spec declares a repository mock, service builder, token-row lookup, refresh/logout/status request helper or DTO literal that now exists under `support/`.
- `auth.controller.refresh-logout.e2e-spec.ts` declares no `refresh()`, `rowOf()` or `activeRowsOf()` of its own.
- Test names are unchanged (identical sorted `fullName` list).
- `backend.md` lists the new modules.

### Verification

Run everything through docker-compose, never on the host:

```
docker-compose run citadel_placeholder_tests yarn coverage
docker-compose run citadel_placeholder_tests yarn lint
```

Prove nothing was lost:

1. **Test names.** Before and after, run `yarn test --json --outputFile=<path>` (through docker-compose) and extract every `fullName` from `testResults[].assertionResults[]`. The sorted lists must be identical. This issue consolidates no tests.
2. **Coverage.** Compare `coverage/coverage-summary.json` for the source files under test. Lines, branches and functions must not drop below the baseline recorded by #83.

## Solution

All new modules live in `backend/src/auth/tests/support/`:

```ts
// support/repo.ts  (moved from repo-mock.test-support.ts, gains `find`)
export type RepoMock<T extends object> = {
  find: jest.Mock; findOne: jest.Mock; findOneBy: jest.Mock;
  create: jest.Mock; save: jest.Mock; update: jest.Mock;
} & Partial<T>;
export function repoMock<T extends object>(): RepoMock<T>;

// support/auth-service.ts
export type AuthServiceHarness = {
  userRepository: RepoMock<User>;
  refreshTokenRepository: RepoMock<RefreshToken>;
  tokenService: { issueTokens; rotateTokens; hashToken; revokeToken; revokeUserTokens }; // jest.Mock each
  eventEmitter: { emit: jest.Mock };
  passwordResetService: { recover: jest.Mock; resetPassword: jest.Mock };
  userApprovalConfig: UserApprovalConfig;
};
export function buildAuthService(overrides?: Partial<AuthServiceHarness>):
  { service: AuthService; mocks: AuthServiceHarness };

// support/admin-service.ts
export function buildAdminService(overrides?: Partial<AdminServiceHarness>):
  { service: AdminService; mocks: AdminServiceHarness }; // must accept a `userUpdateService` override

// support/auth-fixtures.ts
export function userRow(over?: Partial<User>): User;
export function pendingUserRow(over?: Partial<User>): User;
export function deniedUserRow(over?: Partial<User>): User;
export const ACTIVE_REFRESH_TOKEN: RefreshToken;
export function expiredRefreshToken(): RefreshToken;
export function revokedRefreshToken(reason?: RevokedReason): RefreshToken;
export function registrationBody(over?: Record<string, unknown>): { username; email; password };

// support/expectations.ts  (service-level exceptions; HTTP bodies stay in error-body.ts)
export function expectUnauthorized(promise: Promise<unknown>, message?: string): Promise<void>;
export function expectHttpError(promise: Promise<unknown>, status: number, code: ErrorCodes, message: string): Promise<void>;

// support/token-rows.ts  (replaces rowOf, activeRowsOf and tokenRowsOf)
export function tokenRowOf(ctx: TestAppContext, refreshToken: string): RefreshToken;          // throws if missing
export function activeTokenRowsOf(ctx: TestAppContext, sessionUuid: string): RefreshToken[];
export function tokenRowsOfUser(ctx: TestAppContext, username: string): RefreshToken[];

// support/session-requests.ts  (replaces both local refresh() copies, plus logout/status)
export function refresh(ctx: TestAppContext, refreshToken: string): request.Test;
export function logout(ctx: TestAppContext, refreshToken: string): Promise<void>;           // expects 204
export function status(ctx: TestAppContext, refreshToken: string): request.Test;            // expects 201

// support/admin-review.ts
export function adminCookie(ctx: TestAppContext): Promise<string>;                          // built on loginCookie
export function seedUser(ctx: TestAppContext, username: string, email: string, status: UserStatus): Promise<void>;
export function loginTwiceAndLogoutOnce(ctx: TestAppContext, username: string): Promise<string>;
export function expectRevokedForDeny(ctx: TestAppContext, username: string): void;
```

The exact helper names are a suggestion. Every signature must preserve the current call semantics. In particular, `refresh` returns `request.Test`: it is thenable, so the existing `await refresh(...)` call sites keep working without a second variant.

Steps:

1. Move `repo-mock.test-support.ts` to `support/repo.ts` and add `find`. `repoMock()` keeps its current behaviour: `create` echoes its input, and `save` resolves with a default `id` of 1. Update all four importers in the same commit (`token.service.spec.ts`, `session-status.service.spec.ts`, `password-reset.service.spec.ts`, `auth.service.spec.ts`). Leave no re-export shim.
2. Delete the local `UserRepoMock`/`userRepoMock()` from `admin.service.spec.ts`; use `repoMock()`.
3. Add the modules above and rewire `auth.service.spec.ts`, `admin.service.spec.ts`, `password-reset.service.spec.ts`, `admin.controller.review.e2e-spec.ts` and `auth.controller.refresh-logout.e2e-spec.ts` to use them.
4. `adminCookie` reuses the existing `loginCookie` from `support/auth-requests.ts`. No second login helper is introduced.
5. Add the new modules to the support-folder inventory in `docs/agents/architecture/backend.md`.

### Pitfalls

- `admin.service.spec.ts` rebuilds the service by hand, with a real `new UserUpdateService(...)`, to simulate a concurrent deny. `buildAdminService` must support that override.
- `auth.service.spec.ts` mutates shared state: the approval-required case reassigns `userApprovalConfig` and calls `buildService()` again mid-test. The override-taking harness removes that mutation. Do not preserve it.
- `password-reset.service.spec.ts` spies on `bcrypt.hash` and restores it in `afterEach`. If the spy moves to a helper, the restore stays in the file that installs it.
- The review e2e `seedUser` reuses the admin's `passwordDigest` to avoid one bcrypt hash per user. This is a deliberate performance choice: preserve it.
- `useTestApp` returns getters because instances are reassigned in `beforeEach`. Any helper taking a `TestAppContext` must read through the getters at call time (`ctx.app`, `ctx.refreshTokenRepo`), never destructure them at import or `describe` time, or it captures stale instances.
- `by account status`'s `setStatus()` mutates `ctx.userRepo.rows[0]` and stays local to that block. It is out of scope here.

### Rules shared by every sub-issue of #78

- No production source changes. No assertion is deleted or weakened.
- A `describe` block moved to its own file keeps every test's full name verbatim, including the outer `describe` it was nested in.
- Relative imports use explicit `.js` extensions (NodeNext ESM). Support modules are no exception.
- A support module never registers `beforeEach`/`afterEach` at import time. The only exception is `useTestApp`, which must be called synchronously inside a `describe` body.
- Size target: no `*.spec.ts` or `*.e2e-spec.ts` touched here exceeds 12 KB. This is orientation reviewed in PR, not a build gate. Modules under `tests/support/` are exempt.

## Benefits

- One repository mock and one set of builders, fixtures and request helpers for the auth specs, instead of per-file copies that drift.
- #86, #87 and #88 become pure moves of `describe` blocks, which keeps their diffs reviewable.
- Removes the mid-test mutation of shared state in `auth.service.spec.ts`.
