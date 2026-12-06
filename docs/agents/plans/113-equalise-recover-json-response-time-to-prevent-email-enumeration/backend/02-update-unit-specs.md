# Update the recover unit specs

Update `password-reset.service.recover.spec.ts` for the deferred issuance. Add a small helper to
the test support that flushes the deferred work, e.g.
`flushDeferred = () => new Promise((resolve) => setImmediate(resolve))`. Node drains the
microtasks after each `setImmediate` callback, so one flush lets a resolved `save` mock and the
follow-up `emit` complete. Prefer that over `jest.useFakeTimers()`, unless the existing specs
already use fake timers.

Cases:
- Known (approved) user: the existing token, event, hashing and "never persists plaintext"
  assertions keep working once `await flushDeferred()` runs after `recover()`.
- Known user: right after `recover()` resolves, and **before** flushing, `save` and `emit` have
  not been called. This proves issuance is off the request path.
- Known user, with a `passwordResetTokenRepository.save` that never resolves
  (`new Promise(() => {})`): `recover()` still resolves.
- Known user, with a rejecting `save`: `recover()` resolves to `undefined`, and after flushing
  `logger.error` was called with `userId` and the reason (but no email or token), and `emit` was
  not called.
- Pending user: still gets a token and the event after flushing.
- Unknown and denied emails: flush, then assert no `save` and no `emit`, so the "none" assertion
  is not vacuous.

`auth.service.recover.spec.ts` only checks delegation and should need no change. Check it anyway.

## Files to Change
- `backend/src/auth/tests/password-reset.service.recover.spec.ts` — flush before asserting, plus
  the new deferral and error cases.
- `backend/src/auth/tests/support/password-reset-service.ts` (or a shared support file) — the
  `flushDeferred` helper.
