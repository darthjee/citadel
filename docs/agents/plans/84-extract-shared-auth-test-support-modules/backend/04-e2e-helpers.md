# e2e token-row, session-request and admin-review helpers

`TestAppContext` is currently a non-exported `type` in `auth.controller.e2e-test-support.ts`. Export it, and have the support modules import it with `import type`. That avoids a runtime cycle, since `auth.controller.e2e-test-support.ts` already imports from `support/`. Every helper reads `ctx.app`, `ctx.userRepo` and `ctx.refreshTokenRepo` at **call time**, through the getters. Never destructure them at module or `describe` scope.

**`support/token-rows.ts`** has three helpers:

- `tokenRowOf(ctx, refreshToken)` replaces the top-level `rowOf` in `auth.controller.refresh-logout.e2e-spec.ts`. It matches on `tokenHash === hashToken(refreshToken)` and throws `'refresh token row not found'` when nothing matches.
- `activeTokenRowsOf(ctx, sessionUuid)` replaces `activeRowsOf`: same `sessionUuid`, and `!revokedAt`.
- `tokenRowsOfUser(ctx, username)` replaces the review spec's `tokenRowsOf`. It resolves the user id from `ctx.userRepo.rows` by username, then filters on `userId`.

**`support/session-requests.ts`** has three helpers:

- `refresh(ctx, refreshToken): request.Test` POSTs `/auth/refresh.json` with no `.expect`. It replaces both local `refresh()` copies. The `session-wide logout` copy returned `Promise<request.Response>`, and `await`ing a `request.Test` yields the same `Response`, so its call sites are unchanged.
- `logout(ctx, refreshToken): Promise<void>` sends DELETE `/auth/logoff.json` and expects 204.
- `status(ctx, refreshToken): request.Test` POSTs `/auth/status.json` and expects 201.

`setStatus()` in `by account status` stays local.

**`support/admin-review.ts`** has four helpers:

- `adminCookie(ctx)` registers `obi-wan` (`obi-wan@example.com`) with `registerUser` and sets `isAdmin = true` on its row. It then returns `loginCookie(ctx.app, 'obi-wan')`, reusing `support/auth-requests.ts`'s `loginCookie`, with no second login implementation. The spec's `beforeEach` keeps assigning `adminCookie`/`adminId`; rename the spec's local `let adminCookie` (for example to `cookie`) if it shadows the import.
- `seedUser(ctx, username, email, status)` must keep reusing `obi-wan`'s `passwordDigest`, the deliberate bcrypt-avoidance choice. Keep the explanatory comment.
- `loginTwiceAndLogoutOnce(ctx, username)` is unchanged in behaviour (password `my-password`).
- `expectRevokedForDeny(ctx, username)` takes a username, as today, and is built on `tokenRowsOfUser`.

The review spec's small local helpers (`userRow`, `userId`, `post`, `getProtected`, `usernames`) and its constants (`GATE_401`, `NOT_PENDING`) may stay local. Move one only if it is needed by a support module.

Rewire `auth.controller.refresh-logout.e2e-spec.ts` and `admin.controller.review.e2e-spec.ts`. Afterwards the refresh-logout spec declares no `refresh`, `rowOf` or `activeRowsOf` of its own.

## Files to Change
- `backend/src/auth/tests/auth.controller.e2e-test-support.ts` — `export type TestAppContext`
- `backend/src/auth/tests/support/token-rows.ts` — new
- `backend/src/auth/tests/support/session-requests.ts` — new
- `backend/src/auth/tests/support/admin-review.ts` — new
- `backend/src/auth/tests/auth.controller.refresh-logout.e2e-spec.ts` — use `token-rows` and `session-requests`
- `backend/src/auth/tests/admin.controller.review.e2e-spec.ts` — use `admin-review` and `token-rows`
