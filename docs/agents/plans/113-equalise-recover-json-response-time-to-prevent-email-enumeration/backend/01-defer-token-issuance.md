# Defer token issuance in PasswordResetService#recover

Change `PasswordResetService#recover` so the request path is identical for every email:

1. Log `password recovery requested`, then look up the user by email (unchanged).
2. Unknown or denied user: log `password recovery user not found` and return (unchanged).
3. Approved or pending user: log `password recovery user found` (unchanged). Then, instead of
   awaiting `issueToken`, schedule a private method (e.g. `#issueAndNotify(user)`) with
   `setImmediate`, and return without awaiting it. Nothing token-related (not even `randomBytes`
   or hashing) runs before `recover()` resolves.
4. `#issueAndNotify(user)` awaits `issueToken(user)` and then emits `password-recovery.requested`
   with the same `PasswordRecoveryRequestedEvent(user.id, token, resetUrl, user.email)` payload
   as today. It wraps everything in `try/catch`. On failure it logs at `error` (e.g.
   `password recovery token not issued`, `context: 'PasswordResetService'`, `userId`, `reason` =
   the error message). Never log the email, token or reset URL. It never rethrows: the
   `setImmediate` callback must not produce an unhandled rejection (call it as
   `void this.#issueAndNotify(user)`).

`issueToken` stays public and unchanged: the admin recovery-link and send-recovery-email flows
call it directly and still await it.

Update the doc comments so they describe the new contract:
- `PasswordResetService#recover`: issuance and the event happen in a deferred task after
  `recover()` resolves. It resolves after the same work (lookup and logs) on every path, so
  neither the response nor its timing depends on whether the email matched. Remove "Resolves once
  the (possible) token/event have been created".
- `AuthService#recover` (`auth.service.ts`, around line 128): same `@returns` fix.
- `AuthController#recover`: its "no status, body, or timing difference" claim is now true. Keep
  it, and point to `PasswordResetService#recover` instead of `AuthService#recover` if that reads
  better.

## Files to Change
- `backend/src/auth/password-reset.service.ts` — defer issuance and the emit, add the
  error-catching private method, update the doc comment.
- `backend/src/auth/auth.service.ts` — update `recover`'s `@returns` doc.
- `backend/src/auth/auth.controller.ts` — doc comment touch-up only (the controller stays thin).
