# Update the recovery e2e specs

In `auth.controller.recovery.e2e-spec.ts`:

- `creates a password-reset token only when the email matches an account`: flush the deferred
  work (the same `flushDeferred` helper, or wait for the `password-recovery.requested` event)
  before each `passwordResetTokenRepo.rows` assertion. The token row no longer exists the moment
  the response arrives.
- `creates no token and fires no event for a denied email`: flush before asserting, so the
  negative assertions cover the deferred task too.
- `requestRecoveryToken` / `recoveryToken` already wait on the emitted event. Leave them as they
  are.
- Keep `answers recover.json identically for a denied, an unknown and an approved email`, and
  make sure a pending user is covered too, if not already.
- New case: make the token repository's `save` reject for a known email (e.g. `jest.spyOn` on
  `ctx.passwordResetTokenRepo.save`). The response is still `200 { sent: true }` and identical to
  the unknown-email response. Flush, and restore the spy.

The integration specs (`backend/src/auth/tests/integration/`) hit a real MySQL. If any of them
asserts a reset-token row right after `recover.json`, apply the same flush there.

## Files to Change
- `backend/src/auth/tests/auth.controller.recovery.e2e-spec.ts` — flush before token/event
  assertions, plus the failing-insert case.
- `backend/src/auth/tests/integration/*` — only if one asserts recover-created token rows.
