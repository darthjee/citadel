# Testing

Part of the [Auth module](../auth.md).

The user-approval and session-gate behavior is covered by `tests/auth/session/session.service.spec.ts`,
`tests/auth/session/session-status.service.spec.ts`, `tests/auth/account/user-approval.config.spec.ts`,
`tests/auth/session/auth.controller.session-gate.e2e-spec.ts`,
`tests/auth/account/auth.controller.user-status.e2e-spec.ts` and
`tests/auth/admin/admin.controller.review.e2e-spec.ts`. E2e specs replace the real `SESSION_LOOKUP`
with `tests/support/auth/doubles/in-memory-session-lookup.ts` (`InMemorySessionLookup`), backed by the
in-memory repositories.

- `tests/auth/**/auth.service.*.spec.ts` — unit specs (one file per `AuthService` method, built via
  `buildAuthService`), mocked repositories, port of the old
  `Authenticator_spec.js`/`Registrar_spec.js` coverage plus the JWT/refresh/logout behavior.
- `tests/auth/**/auth.controller.*.e2e-spec.ts` — e2e specs via `supertest` against a real
  `INestApplication` with in-memory fake repositories (see `architecture/backend/testing.md`'s Testing
  section): login flow, refresh-token rotation (including replay/expiry rejection), logout, and
  the global `JwtGuard` (public routes, missing/invalid/valid access token) against two
  throwaway controllers defined in the spec itself.
- `tests/auth/admin/admin.service.*.spec.ts` — unit specs (one file per `AdminService` method, built via
  `buildAdminService`), mocked repositories: `searchUsers`
  with/without a query, `generateRecoveryLink`/`sendRecoveryEmail` user-found/not-found paths,
  and the mail `sent`/`skipped`/throwing outcomes for `sendRecoveryEmail`.
- `tests/support/auth/doubles/in-memory-repo.ts` — the single shared in-memory fake TypeORM
  repository (`createInMemoryRepo`/`matchesCondition`), re-exported by
  `tests/support/auth/apps/auth.controller.e2e-test-support.ts` and
  `tests/support/auth/apps/authorization-request.controller.e2e-test-support.ts`.
- `tests/auth/admin/admin.controller.e2e-spec.ts` — e2e specs, built via the shared `buildTestApp({
  adminGuard: true, registerDefaultUser: false })` from `auth.controller.e2e-test-support.ts`,
  plus the global `JwtGuard`/`AdminGuard` pair registered as `APP_GUARD`s: unauthenticated (`401`)
  and authenticated-non-admin (`403`) rejection on all three routes, an admin caller's documented
  response shapes, `404` for an unknown user id, and `X-Skip-Cache: true` on every response.
