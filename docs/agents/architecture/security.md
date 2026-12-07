# Security

Cross-cutting security posture decisions that span the backend, the Tent proxy and the
frontend. Per-module details live in the [Auth module](../modules/auth.md): the
[JWT/refresh-token flow](../modules/auth/jwt-refresh-flow.md) and
[admin authorization](../modules/auth/admin-authorization.md).

## Parts

- **[CSRF](security/csrf.md)** — how browser cookie requests are protected against cross-site forgery: layers, `OriginGuard` decision table, accepted residual risk and rules for future changes.
- **[Per-caller proxy cache](security/per-caller-cache.md)** — the properties that keep the proxy's user-scoped cache from leaking one user's data to another.
- **[Session-lookup gate](security/session-lookup-gate.md)** — per-request session check in `JwtGuard`: non-disclosure rules, races, accepted risks and costs.
- **[Owner-scoped data](security/owner-scoped-data.md)** — security properties of user-or-organization-owned data: the 404/403 contract, no client-supplied owner or role, name handling, accepted gaps and what structural tests miss.
- **[Review checklist](security/review-checklist.md)** — the rules reviewers apply to owner-scoped modules and organization routes.
