# Add PasswordRecoveryAbuseGuardService

Add the counting and recording logic as an internal `AuthModule` collaborator, modelled on `AuthorizationRequestAbuseGuardService`. It is a provider but is not exported. It takes `Repository<PasswordRecoveryRequest>` and `ConfigService` by injection and never reads env vars directly.

**Constants:**
- `DEFAULT_PASSWORD_RECOVERY_LIMIT = 5`
- `DEFAULT_PASSWORD_RECOVERY_WINDOW_MS = 900000` (15 minutes)

Each constant gets a comment naming its env var.

**Methods:**
- `async isOverLimit(ip: string, email: string): Promise<boolean>`
  1. Compute `windowStart = now - windowMs`.
  2. Run two counts in parallel with `Promise.all`, never short-circuiting: one by `requestIp: ip` and one by `emailHash: hashEmail(email)`, both with `createdAt: MoreThan(windowStart)`.
  3. Return `ipCount >= limit || emailCount >= limit`.
- `async record(ip: string, email: string): Promise<void>` saves one row with `{ emailHash, requestIp: ip }`.
- A private `#emailHash(email)` returns `hashToken(email.normalize('NFKD').replace(/\p{M}/gu, '').trim().toLowerCase())`, using `backend/src/core/token-hash.ts`. The NFKD decomposition and combining-mark stripping mirror the accent- and case-insensitive `utf8mb4_0900_ai_ci` collation of `auth_users.email`, so accented and fullwidth spellings that resolve to the same user share one count. Normalizing here applies to counting only. The user lookup does not change.
- Private `#limit()` and `#windowMs()` read their values with `getNumberConfig`:
  - `#limit()`: `CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_LIMIT`
  - `#windowMs()`: `CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_WINDOW_MS`

Register the service in `AuthModule`'s `providers`.

**Unit spec**, mirroring `authorization-request-abuse-guard.service.spec.ts`:
- under the limit;
- over by IP only;
- over by email only;
- both counts are queried even when the IP count is already over;
- the limit and window fall back to their defaults when the env vars are unset or not numbers;
- `Foo@X.com` and ` foo@x.com ` produce the same `emailHash` query;
- `record` saves the hash, never the plaintext email.

## Files to Change
- `backend/src/auth/password-recovery-abuse-guard.service.ts` — new service.
- `backend/src/auth/auth.module.ts` — add the provider.
- `backend/src/auth/tests/password-recovery-abuse-guard.service.spec.ts` — new unit spec.
