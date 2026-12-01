# Security

Cross-cutting security posture decisions that span the backend, the Tent proxy and the
frontend. Per-module details (JWT, refresh tokens, admin authorization) live in
[`docs/agents/modules/auth.md`](../modules/auth.md).

## CSRF

Citadel Placeholder authenticates browsers with a cookie (`access_token`, read only by `JwtGuard` in
`backend/src/core/jwt.guard.ts`), and browsers attach cookies automatically. That makes
Cross-Site Request Forgery a real threat, so Citadel Placeholder protects against it on purpose, in layers.
The proxy's [per-caller cache](#per-caller-proxy-cache) keys entries on that cookie; this is
**not** an anti-CSRF mechanism.

### Layers

1. **`SameSite=Strict` cookie**: `access_token` is `httpOnly` + `Secure` + `SameSite=Strict`
   (`backend/src/auth/auth-response.ts`, locked in by the login e2e spec). Browsers never send it
   on a cross-site request, so a forged request from another site arrives unauthenticated.
2. **Credentialed CORS allowlist**: CORS is off (same-origin only) unless
   `CITADEL_PLACEHOLDER_ALLOWED_ORIGINS` or, as a fallback, `FRONTEND_BASE_URL` is set
   (`backend/src/core/cors-config.ts`). This stops other sites from *reading* responses. It does
   not stop a request from being *sent*: a plain HTML form `POST` needs no preflight, and Nest's
   default body parsers accept `application/x-www-form-urlencoded`.
3. **`OriginGuard`**: `backend/src/core/origin.guard.ts` is the first global `APP_GUARD`, ahead
   of `JwtGuard`. It rejects every cross-site `POST`/`PUT`/`PATCH`/`DELETE` with `403`, whether
   the route is authenticated or not. It trusts exactly the origins CORS trusts: the list
   resolved by `buildCorsOptions`, so there is one source of truth. Under the dev-only `*`
   allowlist it trusts any origin, the same as CORS. Because it runs before `JwtGuard`, a forged
   request to an authenticated route gets `403`, not `401`.

`OriginGuard`'s decision table (safe methods `GET`/`HEAD`/`OPTIONS` always pass, so CORS
preflights keep working):

| `Sec-Fetch-Site` | `Origin` | Result |
|---|---|---|
| `same-origin` or `none` | any | allow |
| `same-site` or `cross-site` | in trusted origins | allow |
| `same-site` or `cross-site` | absent or untrusted | **403** |
| absent | absent | allow (non-browser client) |
| absent | trusted, or its host equals the request's `Host` header | allow (older browsers) |
| absent | any other value | **403** |

Edge cases, decided in the implementation (`isCrossSiteRequestAllowed` in the same file):

- An unrecognized `Sec-Fetch-Site` value is treated like `cross-site`, so it needs a trusted
  `Origin`.
- An unparseable `Origin`, including the literal `null` (sandboxed iframes, some redirects), is
  never trusted, even under the dev-only `*` allowlist.
- The method check ignores case. If a header is repeated, only its first value is used. The
  `Host` comparison includes the port.

The frontend and the API share one origin through Tent (`*.json` goes to the backend), so the
app's own requests are always `same-origin`. Tent's `default_proxy` handler forwards every
incoming request header unchanged (`getallheaders()` straight into its curl executor, verified in
the `darthjee/tent:0.10.4` image's `ProxyRequestHandler`; recheck on a Tent upgrade), so
`Origin`, `Sec-Fetch-Site` and `Host` reach the backend intact. **Any future proxy rule or
middleware on `*.json` must keep forwarding those three headers.** If one strips or rewrites
them, `OriginGuard` either fails closed (`403` on legitimate requests) or open.

### Unauthenticated routes (login CSRF)

`SameSite` can't help routes that need no cookie: `login.json`, `register.json`, `recover.json`,
`reset-password.json`, `refresh.json`, `status.json` and the device-authorization `create`/`poll`
routes. On those routes the threat is *login CSRF*: a forged form logs the victim into the
attacker's account, or triggers recovery emails. `OriginGuard` covers these routes too, because
it applies to every mutating method regardless of `@Public()`.

### Why requests with neither header are allowed

CSRF is a browser-only attack, and every current browser sends `Sec-Fetch-Site` and/or `Origin`
on a mutating request. A request with neither comes from a non-browser client: the CLI
device-authorization flow, curl, the Navi cache warmer, or the backend's own supertest e2e
specs. Rejecting those would break legitimate tooling without stopping any browser-borne
attack.

### Accepted residual risk

- **Same-site or allowlisted attackers**: an origin in `CITADEL_PLACEHOLDER_ALLOWED_ORIGINS` is fully
  trusted. A compromised allowlisted origin can forge requests, so keep the allowlist minimal.
  Never use `*` outside development (boot already refuses it when `NODE_ENV=production`).
- **Browsers that send neither header**: very old browsers fall into the "non-browser" row and
  rely on `SameSite=Strict` alone. That still covers the authenticated routes; only the
  unauthenticated ones are exposed there.
- **Proxy cache cleanup before rejection**: the `*.json` rule runs Tent's
  `CacheCleanupMiddleware` before the request reaches the backend, so a forged mutating request
  can still clear the proxy cache folders it targets (`collection`, `entity`) even though
  `OriginGuard` then rejects it with `403`. The effect is only cache churn: no data changes and
  nothing leaks. The cached entries are mostly cheap per-caller reads (see
  [API Caching](./caching.md)). A rejected write triggers no `X-Cache-Invalidate`.
  This is accepted for now; revisit it if the cache starts carrying expensive shared data.
- **Form-encoded bodies**: Nest's default `urlencoded` parser stays enabled. With `OriginGuard`
  in place, a cross-site form never reaches a handler, so this is harmless.

### Rules for future changes

- **No state change over `GET`** (or `HEAD`/`OPTIONS`). Those methods skip `OriginGuard`. Today
  the only `GET` routes are the public `/health.json` and `/ready.json` probes; `/ready.json`
  exposes only per-check `up`/`down` states, never error details.
- **Don't relax the cookie**: `access_token` stays `httpOnly` + `Secure` + `SameSite=Strict`.
- **Don't bypass `OriginGuard`**: new mutating routes get it automatically as a global guard.
  Don't add an opt-out, and don't register another guard ahead of it that short-circuits.
- **Header-based auth needs its own review**: an `Authorization: Bearer` flow isn't sent
  automatically by browsers, so it changes the CSRF analysis. It also must not be added
  alongside the cookie without a security review.
- **Allowlist changes are trust changes**: `CITADEL_PLACEHOLDER_ALLOWED_ORIGINS`/`FRONTEND_BASE_URL` define
  both CORS and CSRF trust (see `docs/agents/environment-variables.md`).

## Per-caller proxy cache

The proxy stores `user-scoped` responses, so a wrong key or class can serve one user's data to
another. The model is defined in [API Caching](./caching.md); these are the properties that keep
it from leaking:

- **Opt-in:** only a `2xx` response carrying `X-Cache-Allow` is stored, which the backend sends on
  `public`/`user-scoped` GETs only. A route that forgets its policy is not stored.
- **Key:** `sha256(access token|query)`, so only the exact token reads its entries. An unusable
  cookie (duplicated, malformed, expired) neither reads nor writes the cache, and a cookie-bearing
  request never reads the shared (cookieless) key.
- **Cookie-only identity:** the key covers the `access_token` cookie, nothing else. A route whose
  response depends on another header or cookie must be `never`, and any new authentication
  channel (e.g. `Authorization`) needs the hasher and the guard reviewed first.
- **`public` is a security claim:** a `public` response is shared between cookieless callers.
- **A cache hit skips every backend guard.** The proxy checks only the token's `exp`, not its
  signature or session, so the [session-lookup gate](#session-lookup-gate) does not apply to
  cached entries: a revoked session keeps reading its own cached entries until the token expires.
  See [Known limits](./caching.md#known-limits).
- **Files on disk:** per-caller bodies live in the proxy's cache folder, which must never be
  served or listed directly by the web server. `Set-Cookie` is never stored.

## Session-lookup gate

`JwtGuard` (`backend/src/core/jwt.guard.ts`) does not trust the access token's claims alone: on
every non-`@Public()` request it resolves the token's `sid` claim to an active session of an
`approved` user through the `SESSION_LOOKUP` port, and builds `request.user` (including
`isAdmin`) from the DB row. Logout, password reset, replay detection, admin deny and admin
demotion therefore take effect on the **next request** that reaches the backend, not after the
access-token TTL (for cached reads, see [Per-caller proxy cache](#per-caller-proxy-cache)). See
[Auth → Session-lookup gate](../modules/auth.md#session-lookup-gate) for the mechanics and
[User approval](../modules/auth/user-approval.md) for the status rules.

### Non-disclosure

- Every gate rejection (bad signature, expiry, malformed claims, no `sid`, revoked/expired
  session, another user's session, a `pending` or `denied` user) answers the **identical**
  `401 Invalid or expired access token`, byte-for-byte apart from `timestamp`. A DB error stays
  a `500`, never a misleading `401`.
- A **denied** account looks like a logged-out or unknown one everywhere, except login **after a
  correct password** (`403 USER_DENIED`). A wrong password keeps the `401`, so the status cannot
  be probed without the password.
- `status.json` reveals only `pending`, and only to the holder of that user's own valid session.
  A denied user's `status.json` is byte-for-byte the anonymous answer.
- Password recovery gives the same response and caller-visible side effects for every status:
  `recover.json` always answers `200 { sent: true }` (a denied user is treated like an unknown
  email), and a denied user's reset token fails with the same `400` as an unknown one, checked
  before any password hashing. **Response time is not equalised** for `recover.json`: the
  known-user path inserts a token and fires an event that the unknown/denied path skips. That
  gap predates the feature; denied simply sits on the unknown side.
- The device-authorization poll answers a non-approved requester with the same
  `{ "status": "denied" }` as a request the approver denied. `create` is identical for every
  status.
- The auth endpoints' `user` payload never carries `status`; only admins see it.
- Registering with a denied account's username or email gets the existing `409`, which reveals
  nothing registration does not already reveal for any account.

### Races

1. **Approve vs deny on the same user.** Approve is a conditional update
   (`WHERE id = ? AND status = 'pending'`), so it never overwrites a deny: a late approve gets
   `422 USER_NOT_PENDING`; a late deny succeeds and wins.
2. **A rotation or winning device poll racing deny's bulk revoke.** Either can insert a new
   active refresh-token row right after deny revoked every active one. Three layers close it:
   `refresh.json` re-checks the user and revokes a denied user's token with `admin_denied`; the
   poll re-checks the requester right before minting and moves the request `logged → denied`;
   and the gate requires `approved` regardless.
3. **Concurrent refreshes of one token / logout with a stale token.** Rotation is a
   single-winner conditional revoke in one transaction with the insert, and logout revokes the
   whole session, so a session never forks into two active chains that outlive a logout or a
   deny.
4. **Deny's two writes.** The status update and the bulk revoke are separate writes. If the
   revoke fails, the gate still answers `401`, the `refresh.json` / `status.json` re-checks
   revoke leftovers, and a retried deny (allowed on an already denied user) revokes the rest.
5. **Approval with several tabs open.** No race: the session is untouched, and each tab
   re-checks `status.json` (which is passive) on window focus.

### Accepted risks and costs

- **One admin can deny every other admin.** Only self-deny is refused, and there is no un-deny
  through the application: recovering from a rogue admin needs a DB change.
- **One DB lookup per authenticated request.** The gate runs a single indexed query on
  `auth_refresh_tokens.session_uuid` (joined to `auth_users` by primary key) on every
  non-`@Public()` request — the price of immediate revocation.
- **Denied accounts keep their username and email** (the row is never deleted).
- **The approval flag is boot-time only.** Changing it needs a restart; it never affects
  existing users.

## Owner-scoped data

Domain data owned by a user or an organization, and the organizations themselves. The mechanism
(guard, check order, decorators, filters, roles) is in [Owner context](./owner-context.md); the
module in [Organizations](../modules/auth/organizations.md). These are the security properties it
must keep.

### The 404 / 403 contract

- **Uniform 404.** Every resolution failure answers the same body (`NOT_FOUND` / `Not Found`):
  unknown, malformed (`parseId()` / `parseOrgId()`: `0`, `007`, `abc`, `1e3`, out of range) or
  foreign `:orgId`; a non-member; a non-member **global admin**; another owner's record; a child
  record under another root. The cases are indistinguishable, so neither organizations nor records
  can be enumerated.
- **Uniform 403** (`FORBIDDEN` / `Forbidden`, `orgRoleForbidden()`): only a **member** whose role is
  too low can reach it. It names neither the resource nor the required role.
- **404 before 403.** Membership is resolved before the role is compared; reversing them turns the
  route into an existence oracle. A body `400` may come before the `404` only when it depends on
  the body alone (the organization rename), or after the guard's `404`/`403` (owner-scoped
  routes): either way it reveals nothing.
- **Authentication first.** `pending`, `denied` and unauthenticated callers get the gate's `401`
  and never learn anything about organizations.

### No client-supplied owner or role

- The owner comes only from the URL: the JWT user on personal paths (which carry no user id, so
  another user's personal data cannot even be addressed), or `:orgId` **after** the membership
  check. Services receive the resolved `OwnerContext`, never a raw `organizationId` from the
  request.
- The role comes only from `OrganizationMembership.role` through `findRole()`, re-read on every
  request, never cached, never from a body, query parameter or header.
- `@StrictBody()` rejects any undeclared field (`role`, `organizationId`, `userId`, `user_id`, ...)
  with `400`; DTOs declare no owner or role field; `OrganizationService#create` hard-codes `owner`
  anyway.
- Responses are allowlist serializers: no owner columns, no member lists, no other user's id.

### The global admin grants nothing here

`User.isAdmin` (`AdminGuard` / `@AdminOnly()`) is a platform flag. There is **no `isAdmin`
bypass** anywhere in the owner path: a global admin who is not a member gets the uniform 404 like
anyone else. "An admin can see everything" is false for organizations and personal data.

### Personal data is owner-only

Personal data is visible to its owning user only: never to organization members (even of an
organization the owner belongs to) and never to the global admin. The separation is structural:
`ownerWhere()` / `ownerSqlWhere()` constrain **both** owner columns, and an organization record has
`user_id` `NULL`, so a personal query cannot return it.

### The user reference means owner, never creator

A record's `user_id` names its **owner**. An organization record is owned by the organization, not
by the member who created it (its `user_id` is `NULL`), so suspending or denying that member
orphans nothing. There is no `created_by` column and no authorship trail.

### Organization names

The only free-text field in the organization domain: trimmed, non-empty, at most **255 code
points** (not UTF-16 units: an emoji is two units but one code point, so a `name.length` check
would reject valid names), no Unicode control characters (`Cc`); other Unicode is allowed and
names are not unique. The backend stores the name as given (trimmed); escaping is the renderer's
job: the frontend renders names as React text only, never through `dangerouslySetInnerHTML`. Names
are never logged.

### Accepted gaps

- **No rate limit or cap on `POST /orgs.json`**: a user may create organizations as fast as the
  platform accepts requests, and the list is not paginated.
- **Logical references.** Owner-scoped modules reference `auth_organizations` without a foreign
  key, so the database would not stop an `organization_id` naming no organization. Today no
  organization can be deleted, so it cannot happen.
- **Cached reads after losing access.** A cache hit skips the backend guards (see
  [Per-caller proxy cache](#per-caller-proxy-cache)): a caller keeps reading their own already
  cached entries until they are invalidated or the token expires. No endpoint removes members or
  lowers roles yet; see [API Caching — Known limits](./caching.md#known-limits).

### What structural tests cannot catch

The [coverage specs](./owner-context.md#tests) catch structural opt-outs visible in decorators (a
missing `@MinOrgRole`, a plain `@Body()`, an owner-scoped `public` route, a write without an
invalidation). They pass while every one of these is broken:

| Missed failure | Why it slips through |
|---|---|
| A query without `ownerWhere()` | The query is well-formed; only the **absence** of a filter is wrong |
| A role or owner field in a DTO | `@StrictBody()` is present; the DTO merely declares a field it should not |
| A `403` thrown before the `404` | Both exist; only their order is wrong |
| A `404` body that differs by case | Each throw is uniform; the set of throws is not |
| A service receiving a raw `organizationId` | Valid TypeScript |
| A cached role | A performance choice, not a decorator violation |

That gap is what the review checklist and the e2e assertions in
[Owner context — Tests](./owner-context.md#what-to-assert) are for.

### Review checklist

For user-or-organization-owned modules and the organization routes (the `data-access` and
`security` reviewers apply it; user-owned modules keep the usual per-user checks):

| # | Rule | Where a violation would live |
|---|---|---|
| 1 | Every query is filtered through the `OwnerContext` resolved by `OwnerContextGuard` (`ownerWhere()` / `ownerSqlWhere()`); children are only looked up under their resolved root | Repository calls and raw SQL in the module's service |
| 2 | Personal queries use **only the JWT user** as owner | The service's personal branch |
| 3 | Every `/orgs/:orgId/...` route checks membership of `:orgId`: mounted with `@OwnerScopedController()` (or `@OwnerScoped()`), never hand-mounted | The controller decorator |
| 4 | No owner fields are read from input (the URL beyond `:orgId`, or the body) or written to output | The DTO (`@StrictBody()` and its fields) and the serializer |
| 5 | Unknown id, wrong context and non-member all get the **same** uniform `404` | The lookups that throw `404`: the same `ownerNotFound()` for every case |
| 6 | Every owner-scoped write declares `@MinOrgRole`; organization routes outside the mechanism check the role in the service; record-dependent rules check it in the service and **fail closed** | `@MinOrgRole` on the method or class; `OrganizationService` |
| 7 | The role never comes from input, only from the membership through `findRole()`, re-read per request | Any code reading a role from a body, query or header, or caching it |
| 8 | The non-member `404` comes before any `403` | The guard's or service's ordering |
| 9 | The `403` body is uniform | `orgRoleForbidden()` versus a hand-built error |
| 10 | There is no `isAdmin` bypass | Anything consulting `User.isAdmin` in an owner-scoped path |
