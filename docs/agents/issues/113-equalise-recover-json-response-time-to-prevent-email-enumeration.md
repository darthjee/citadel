# Issue: Equalise recover.json response time to prevent email enumeration

## Description

`POST /auth/recover.json` (password recovery) is meant not to disclose whether an email has an account: it always answers `200 { sent: true }` for a known, unknown or denied email. Its **response time** still differs. The known-user path awaits `PasswordResetService#issueToken` (`randomBytes` + token hash + one `INSERT` into `auth_password_reset_tokens`) before the controller responds, and the unknown/denied path skips that work. The `password-recovery.requested` emit is synchronous, and the mail listener (`PasswordRecoveryRequestedListener`) is not awaited, so the email send is already off the request path. The gap is essentially one DB write.

This gap is documented as an accepted risk in `docs/agents/architecture/security/session-lookup-gate.md` (Non-disclosure) and in `docs/agents/backend/routes/auth/classic-endpoints.md`. It predates the user-approval feature.

## Problem

- An attacker timing many `recover.json` requests can tell registered (approved/pending) emails from unknown/denied ones, because only the first group pays for the token `INSERT`.
- A DB failure on the token `INSERT` currently turns the known-user path into a `500` while the unknown path stays `200`, which is a second enumeration oracle.
- `AuthController#recover`'s JSDoc claims "no status, body, or timing difference", and the code does not honour that.

## Expected Behavior

- `recover.json` does the same request-path work (user lookup and log line) for every email, so its response time no longer depends on whether the email belongs to an approved/pending user.
- It always answers `200 { sent: true }`, including when token issuance fails for a known user. That failure is logged server-side.
- Approved and pending users still receive a single-use reset token and the recovery email, just after the response instead of before it. Denied users still behave like unknown emails.
- The docs no longer list "Response time is not equalised" as an accepted risk.

## Solution

Move token issuance and event dispatch **off the request path**. `PasswordResetService#recover` does, on every path, only the user lookup and the log line, then returns. For an approved/pending user it schedules the rest as a detached, deferred task (for example `setImmediate`, so not even the synchronous `randomBytes`/hash part runs before the response):

1. `issueToken(user)`;
2. emit `password-recovery.requested`.

The detached task catches and logs its own errors (no unhandled rejection, no leak back into the response).

### Alternatives considered

- **Pad the fast path to a minimum response time.** Rejected: the floor has to beat the slow path's worst case under load, and if it doesn't, the gap comes back. It also slows every request down on purpose.
- **Dummy work on the unknown/denied path** (the `compareOrDummy` pattern used by login and device authorization). Rejected here: the work to mirror is a DB `INSERT`. Mirroring it means writing throwaway rows (`user_id` is a non-null `int`, so this needs a schema change or a sentinel id), cleaning them up, and adding DB load on every unknown-email request. Even then the two writes would not be guaranteed to take the same time.
- **A real job queue.** Rejected: the project has no queue infrastructure. A queue would make the work durable, but recovery is a retryable, user-initiated action, so losing an in-flight token on a crash is acceptable.

### Scope

In scope: `POST /auth/recover.json` only, plus the docs that describe its timing.

Other auth endpoints were checked and are out of scope:

- `login.json`, plus the device-authorization `create`/`authorize`: these already equalise timing (`compareOrDummy`; `create` does the same work for unknown usernames).
- `register.json`: its `409` on a taken username/email already discloses existence, and that is documented as accepted.
- `reset-password.json`: it is keyed by an unguessable token, not by email, so it cannot be used to enumerate accounts.
- Authenticated/admin endpoints: no anonymous enumeration surface.
- Rate limiting `recover.json` is tracked separately in #115.

### Edge cases

- **DB failure on the token `INSERT`.** It happens in the detached task: it is logged, and the response stays `200 { sent: true }`.
- **DB failure on the user lookup.** It affects every path equally, so the `500` stays and leaks nothing.
- **Process shutdown before the deferred task runs.** The token and email are lost and the user retries. This is acceptable for a user-initiated, retryable action.
- **Log lines.** "user found" vs "user not found" are server-side only and not caller-visible, so they stay.

### Backward compatibility

- No API, response or schema change.
- The admin recovery-link and send-recovery-email flows call `issueToken` directly and are unaffected.
- `auth.controller.recovery.e2e-spec.ts` asserts the token row exists right after the response (`toHaveLength(1)`). That assertion has to wait for the deferred task (e.g. await the event or flush the deferred work) before checking. Its `requestRecoveryToken` helper already waits on the event, so it keeps working.

### Testing strategy

Assert the work, not the wall clock. No flaky timing tests.

- Unit (`password-reset.service.recover.spec.ts`): `recover()` resolves without waiting for issuance (e.g. with a token-repository `save` that never resolves, `recover()` still resolves). For a known user the token and event happen after the deferred work is flushed. For unknown and denied emails no token or event happens.
- Unit: a rejecting token `save` in the deferred task is caught and logged, and `recover()` is unaffected.
- E2E (`auth.controller.recovery.e2e-spec.ts`): the response is the same `200 { sent: true }` for known, unknown and denied emails. Adjust the token-row assertion to wait for the deferred work. Add a case where a failing token insert still gives `200`.

### Performance & security considerations

- No extra DB load: unknown-email requests still do only the lookup.
- What remains is event-loop/DB contention from the background `INSERT`, which may slightly slow *concurrent* requests. That is far below network jitter and not a practical oracle.

### Docs to update

- `docs/agents/architecture/security/session-lookup-gate.md` (Non-disclosure): drop the "Response time is not equalised" accepted risk and describe the deferred issuance.
- `docs/agents/backend/routes/auth/classic-endpoints.md` (`recover.json`): same.
- `docs/agents/modules/auth.md`: wherever the recovery flow is described.
- JSDoc of `PasswordResetService#recover`: it currently says "Resolves once the (possible) token/event have been created". Make the controller JSDoc's timing claim true.

## Benefits

- Closes a timing oracle that lets anyone enumerate registered emails.
- Removes the `500`-on-insert-failure oracle as a side effect.
- Drops an accepted security risk from the docs, with no schema change, no extra DB load and no new infrastructure.

Spun off from #103 (docs split).
