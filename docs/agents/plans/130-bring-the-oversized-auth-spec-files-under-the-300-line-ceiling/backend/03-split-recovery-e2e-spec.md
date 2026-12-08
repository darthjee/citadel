# Extract recovery request helpers and split the recovery e2e spec

1. Create `backend/src/auth/tests/support/recovery-requests.ts` with the request helpers that are
   duplicated or local today, each taking the `TestAppContext` (or `INestApplication`) explicitly:
   - `requestRecovery(app, email)`: `POST /auth/recover.json` with `{ email }`, returning the
     `request.Test` so callers can still chain `.expect(...)`.
   - `captureRecoveryToken(ctx, email = 'darthjee@example.com')`: subscribes `once` to
     `password-recovery.requested` on the app's `EventEmitter2`, sends the recover request and
     resolves with the plaintext token. This replaces both `requestRecoveryToken(email)` and
     `recoveryToken()`. Move along the comment explaining why the token is captured from the event.
   - `resetPassword(app, token, password = 'brand-new-password')`: `POST /auth/reset-password.json`.
   - `setUserStatus(ctx, status)`: sets `ctx.userRepo.rows[0].status`.

   Callers that need a specific status code keep chaining `.expect(...)`; the helpers add none
   themselves. The one exception is the `by account status` `recover()`, which expects 200:
   keep that as a `.expect(200)` at its call sites, or as a thin local wrapper.

2. Split `auth.controller.recovery.e2e-spec.ts` by flow. Each file calls `useTestApp()` itself:
   - `auth.controller.recovery.e2e-spec.ts` (kept): only the `recover flow` block.
   - `auth.controller.reset-password.e2e-spec.ts`: the `reset-password flow` block.
   - `auth.controller.recovery-status.e2e-spec.ts`: the `by account status` block.

   Keep `describe('AuthController (e2e)', ...)` with the same nested block names, so test names stay
   the same. Use the new helpers in place of inline `request(...)` chains wherever that shortens
   the code without changing what is asserted. Each file must be < 300 lines.

## Files to Change
- `backend/src/auth/tests/support/recovery-requests.ts`: new; the shared recover, reset and token-capture helpers.
- `backend/src/auth/tests/auth.controller.recovery.e2e-spec.ts`: keeps only the `recover flow` block.
- `backend/src/auth/tests/auth.controller.reset-password.e2e-spec.ts`: new; the `reset-password flow` block.
- `backend/src/auth/tests/auth.controller.recovery-status.e2e-spec.ts`: new; the `by account status` block.
