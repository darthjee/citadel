# Module — Auth

Citadel Placeholder's first backend module, and its only **always-on** module (imported directly into
`AppModule` — see `docs/agents/architecture/modular-pattern.md`'s classification). Owns
Citadel Placeholder's lightweight per-user login (username/password — see
`docs/agents/product.md`). Ported from the pre-migration Express `Authenticator`/`Registrar`/
`UserSerializer` (`backend/lib/accounts/`, `backend/lib/serializers/`, now removed).

## Parts

- **[Routes](auth/routes.md)** — the classic `/auth/*.json` route table (login, register, refresh, logoff, status) with the `user` payload and per-status notes, plus the organization routes.
- **[Admin user routes](auth/admin-user-routes.md)** — the six `AdminController` routes under `/admin` (search, edit, approve, deny, recovery link, recovery email), the `adminUser` payload and the `AuthController` cache policy.
- **[Entities](auth/entities.md)** — the `auth_` tables (users, refresh tokens with `RevokedReason`, authorization requests, organizations) and the dev-only demo-user seed migrations.
- **[JWT/refresh-token flow](auth/jwt-refresh-flow.md)** — access-token JWT and cookie, refresh-token rotation and replay detection, session-wide logout, and registration logging in.
- **[Session-lookup gate](auth/session-lookup-gate.md)** — how `JwtGuard` checks the user's current DB state on every authenticated request, the `SESSION_LOOKUP` port and what takes effect on the next request.
- **[Device authorization](auth/device-authorization.md)** — logging in by approval from an already-logged-in device: entity, routes, status machine, poll token, enumeration safety and hardening limits.
- **[Admin authorization](auth/admin-authorization.md)** — `@AdminOnly()` and `AdminGuard`, how `isAdmin` reaches the frontend, and promoting the first admin.
- **[Events](auth/events.md)** — the `user.registered` and `password-recovery.requested` events and the in-module recovery-mail listener.
- **[Testing](auth/testing.md)** — the unit and e2e specs covering the module and their shared in-memory test support.

Related pages: [User approval](auth/user-approval.md) (account statuses and admin review) and
[Organizations](auth/organizations.md) (optional organization ownership).

CSRF protection for the module's mutating routes (`OriginGuard`) lives in
[`docs/agents/architecture/security/csrf.md`](../architecture/security/csrf.md).
