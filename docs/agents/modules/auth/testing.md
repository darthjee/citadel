# Testing

Part of the [Auth module](../auth.md).

The user-approval and session-gate behavior is covered by `auth/tests/session.service.spec.ts`,
`auth/tests/session-status.service.spec.ts`, `auth/tests/user-approval.config.spec.ts`,
`auth/tests/auth.controller.session-gate.e2e-spec.ts`,
`auth/tests/auth.controller.user-status.e2e-spec.ts` and
`auth/tests/admin.controller.review.e2e-spec.ts`. E2e specs replace the real `SESSION_LOOKUP`
with `auth/tests/support/in-memory-session-lookup.ts` (`InMemorySessionLookup`), backed by the
in-memory repositories.

- `auth/tests/auth.service.*.spec.ts` — unit specs (one file per `AuthService` method, built via
  `buildAuthService`), mocked repositories, port of the old
  `Authenticator_spec.js`/`Registrar_spec.js` coverage plus the JWT/refresh/logout behavior.
- `auth/tests/auth.controller.e2e-spec.ts` — e2e specs via `supertest` against a real
  `INestApplication` with in-memory fake repositories (see `architecture/backend/testing.md`'s Testing
  section): login flow, refresh-token rotation (including replay/expiry rejection), logout, and
  the global `JwtGuard` (public routes, missing/invalid/valid access token) against two
  throwaway controllers defined in the spec itself.
- `auth/tests/admin.service.*.spec.ts` — unit specs (one file per `AdminService` method, built via
  `buildAdminService`), mocked repositories: `searchUsers`
  with/without a query, `generateRecoveryLink`/`sendRecoveryEmail` user-found/not-found paths,
  and the mail `sent`/`skipped`/throwing outcomes for `sendRecoveryEmail`.
- `auth/tests/support/in-memory-repo.ts` — the single shared in-memory fake TypeORM repository
  (`createInMemoryRepo`/`matchesCondition`), re-exported by
  `auth/tests/auth.controller.e2e-test-support.ts` and
  `auth/tests/authorization-request.controller.e2e-test-support.ts`.
- `auth/tests/admin.controller.e2e-spec.ts` — e2e specs, built via the shared `buildTestApp({
  adminGuard: true, registerDefaultUser: false })` from `auth.controller.e2e-test-support.ts`,
  plus the global `JwtGuard`/`AdminGuard` pair registered as `APP_GUARD`s: unauthenticated (`401`)
  and authenticated-non-admin (`403`) rejection on all three routes, an admin caller's documented
  response shapes, `404` for an unknown user id, and `X-Skip-Cache: true` on every response.
