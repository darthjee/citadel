# Wire the guard into the recover flow

Thread the client IP through the endpoint and apply the throttle before the user lookup.

**Controller.** `AuthController#recover` takes `@Req() req: Request` and gets the IP with `extractClientRequestInfo(req, trustedProxyHops)`. It reads `CITADEL_PLACEHOLDER_TRUSTED_PROXY_HOPS` the same way `AuthorizationRequestController#trustedProxyHops` does, falling back to `DEFAULT_TRUSTED_PROXY_HOPS`. If `ConfigService` isn't injected yet, inject it. The controller then calls `authService.recover(dto, ip)` and still returns `{ sent: true }`. Keep the controller thin: it extracts the IP and delegates, nothing more. Update its doc-comment to mention the throttling.

**`AuthService#recover(dto, ip)`** passes both arguments straight through to `PasswordResetService#recover(dto, ip)`.

**`PasswordResetService#recover(dto, ip)`**:
1. Inject `PasswordRecoveryAbuseGuardService`.
2. Keep the `password recovery requested` log line.
3. Call `await this.abuseGuard.isOverLimit(ip, dto.email)` for **every** request, before the user lookup.
4. If the caller is over the limit, log `password recovery throttled` with `{ context: 'PasswordResetService' }`. Do **not** log the email. Then return: no lookup, no record, no deferred task.
5. Otherwise, call `await this.abuseGuard.record(ip, dto.email)`, then continue with the unchanged lookup and the deferred issue-and-notify.
6. Update the method's doc-comment.

The admin flows (`issueToken` callers) are untouched.

**Specs and test support:**
- `tests/support/password-reset-service.ts`: add an `abuseGuard` double, `{ isOverLimit: jest.fn().mockResolvedValue(false), record: jest.fn() }`, to the harness and pass it to the constructor.
- `tests/support/auth-service.ts`: update it if the `recover` signature change requires it.
- `password-reset.service.recover.spec.ts`:
  - A throttled call:
    - doesn't look up the user, record a row, save a token or emit an event;
    - still resolves;
    - logs `password recovery throttled` without the email.
  - An unthrottled call records exactly once, for both known and unknown emails, and passes `ip` and `email` to the guard.
  - The guard is consulted before the user lookup.
- `auth.service.recover.spec.ts`: asserts that `ip` is passed through.
- Fix any other existing spec that calls `recover(dto)` with the old signature.

## Files to Change
- `backend/src/auth/auth.controller.ts` — extract the IP and pass it to `authService.recover`.
- `backend/src/auth/auth.service.ts` — `recover(dto, ip)` pass-through.
- `backend/src/auth/password-reset.service.ts` — inject the guard, check it, record the request.
- `backend/src/auth/tests/support/password-reset-service.ts` — add the guard double to the harness.
- `backend/src/auth/tests/support/auth-service.ts` — adjust if needed.
- `backend/src/auth/tests/password-reset.service.recover.spec.ts` — throttled and unthrottled cases.
- `backend/src/auth/tests/auth.service.recover.spec.ts` — IP pass-through.
