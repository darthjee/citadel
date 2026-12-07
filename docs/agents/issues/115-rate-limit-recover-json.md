# Issue: Rate-limit recover.json

## Description

`POST /auth/recover.json` is `@Public()` and has no rate limiting. Anyone can call it as many times as they want, for any email.

Spun off from #113 (equalise `recover.json` response time), now closed. #113 already defers token creation and the recovery email with `setImmediate`, so this issue only adds throttling.

## Problem

- **Email bombing.** Every request for an approved or pending user mints a reset token and sends a recovery email. An attacker can flood a user's inbox and fill `auth_password_reset_tokens` with rows.
- **Cheaper enumeration attacks.** Timing-based enumeration depends on sending many requests. Without a limit, those requests cost the attacker nothing.

## Expected Behavior

- Requests are counted per client IP and, separately, per email, inside a sliding window.
- Once either count reaches the limit, the endpoint still answers `200 { sent: true }`, but it mints no token, sends no email and records no row.
- Whether a request is throttled never depends on whether the email has an account. Known, unknown and denied emails are counted the same way, so throttling can't be used to find out which emails are registered.
- The API contract does not change. The admin recovery-link and send-recovery-email flows are not throttled.

### Out of scope

- Throttling in the Tent proxy, and CAPTCHAs.
- Rate limiting `POST /auth/reset-password.json`. Its token is 96 hex chars, so brute force is not practical.
- Pruning old rows from the new table. That is tracked in #125.

## Solution

### Where the counts live: a dedicated request-log table

The existing `auth_password_reset_tokens` rows can't hold the counts:

- They store only `userId`: no IP and no email.
- A row is written only for approved or pending users. Requests for unknown or denied emails leave no trace, so a per-IP count over these rows would never see an attacker spraying random emails.
- Admin-issued tokens share the table and would count against the user.

Counting in the proxy is out of scope. An in-memory counter would not survive restarts and would not be shared between backend instances. Both options were rejected.

Add a new entity, `PasswordRecoveryRequest` (table `auth_password_recovery_requests`), and its migration. Columns:

- `id`
- `email_hash`: SHA-256 of the normalized email, computed with the existing `hashToken` helper, so the table never stores plaintext emails.
- `request_ip`
- `created_at`

Index it on `(email_hash, created_at)` and on `(request_ip, created_at)`.

### Guard service

Add `PasswordRecoveryAbuseGuardService`, modelled on `AuthorizationRequestAbuseGuardService`. It is an internal collaborator, not exported from `AuthModule`. Its dependencies are injected, and it reads config through `getNumberConfig`. It has two methods:

- `isOverLimit(ip, email)` counts rows inside the window by `request_ip` and by `email_hash`. It always runs both queries in parallel with `Promise.all`, never short-circuiting, and returns `ipCount >= limit || emailCount >= limit`.
- `record(ip, email)` inserts one row.

Before hashing, normalize the email for counting only, with `trim()` and `toLowerCase()`. The user lookup itself stays unchanged.

### Flow

The controller gets the client IP with `extractClientRequestInfo(req, CITADEL_PLACEHOLDER_TRUSTED_PROXY_HOPS)`, the same way `AuthorizationRequestController#create` does, and passes it on to `AuthService#recover` and `PasswordResetService#recover`. The controller stays thin. `PasswordResetService#recover` then runs these steps:

1. Log `password recovery requested` (unchanged).
2. Call `isOverLimit(ip, email)` for **every** request, before the user lookup.
3. If the caller is over the limit, log `password recovery throttled` without the email, record no row, and return. As with `create`, throttled requests are not recorded. A blocked caller gets access back as old rows leave the window, and a flood of rejected attempts doesn't lock the real owner out for longer.
4. Otherwise, call `record(ip, email)`, then continue with the existing user lookup and the deferred token and email.

### Configuration

| Variable | Default | Meaning |
|---|---|---|
| `CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_LIMIT` | `5` | Requests allowed per IP and, separately, per email inside the window. |
| `CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_WINDOW_MS` | `900000` (15 minutes) | The sliding window the counts cover. |

List both variables in `docs/agents/environment-variables.md` and in the backend env examples. Mention the throttling in the `recover.json` entry of the auth routes doc.

### Edge cases

- **Shared IPs (NAT, offices).** Many users behind one IP share the per-IP counter. Operators can raise the limit.
- **IP spoofing.** The IP comes from `extractClientRequestInfo`, which trusts only the configured number of proxy hops, so a client can't set its counted IP by adding entries to `X-Forwarded-For`.
- **Concurrent requests.** Count-then-insert is not atomic, so a burst can overshoot the limit by a few requests. This is accepted; `create` behaves the same way.

### Testing

- **Unit tests for the guard service**, mirroring `authorization-request-abuse-guard.service.spec.ts`:
  - under the limit, over by IP, and over by email;
  - both counts are queried even when the first is already over;
  - the config falls back to its defaults when unset or not a number;
  - `Foo@x.com` and ` foo@x.com ` count as the same email.
- **Unit tests for `PasswordResetService#recover`:**
  - a throttled call mints no token, emits no event, records no row, and still resolves;
  - an unthrottled call records exactly one row, for known and unknown emails alike.
- **E2E test** in `auth.controller.recovery.e2e-spec.ts`: after `limit` requests, the next one still returns `200 { sent: true }` but produces no token or event, and the response is the same for registered and unregistered emails.

### Performance and security

Each request adds two indexed `COUNT` queries and one insert on the request path. They run whether or not the account exists, so they add no timing difference between registered and unregistered emails.

## Benefits

- Caps how many recovery emails and reset tokens a single email or IP can trigger, which stops inbox flooding.
- Makes request-volume enumeration attacks expensive without revealing whether an account exists.
- Follows the existing DB-backed abuse-guard pattern, and both limits can be set with env vars.
