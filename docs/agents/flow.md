# Flow

## Status

Stub. Citadel Placeholder is a template: only the generic login flow is implemented. Each project derived
from this template documents its own end-to-end request/data flow here, and keeps it updated as
decisions change (see [Product Definitions](product.md)).

## Overview

The backend (NestJS) owns account/login state and the application's persisted data; the
frontend (React/Vite) is served alongside it through the Tent proxy (see
[Architecture](architecture.md)).

## Step by step

1. **Login.** The user logs into Citadel Placeholder (a lightweight, backend-owned account): username/
   password, verified against a bcrypt digest, backed by a JWT `access_token` cookie and a
   rotating refresh token (see `docs/agents/modules/auth/jwt-refresh-flow.md`). The frontend's route-independent
   login modal (`LoginModal`) is the single entry point for this — Password/Register/Recover
   modes, plus a device-authorization mode: the user can instead ask an already-logged-in device
   to vouch for their username, and poll until that device approves or denies the request.

   **Session renewal.** On an authenticated route, a `401` makes the frontend `ApiClient` renew
   the session once (refresh token, then retry). If renewal fails it re-opens the login modal and
   the awaiting call rejects. The public auth routes (login, register, refresh, logout, status,
   recover, reset, device authorization) never attempt renewal: their `401` is shown as-is
   (e.g. "Invalid username or password").

2. _Application-specific steps go here._

## Per-caller cache

User-scoped reads are cached by the Tent proxy **per caller**, keyed on the access token, so one
caller's response is never served to another. When adding one:

1. **Declare the read** `@CachePolicy(CacheClass.UserScoped)` (`@OwnerScopedController()` does it
   for owner-scoped modules). Its GET responses opt into the cache with `X-Cache-Allow`.
2. **Declare the invalidation** on every write that changes it: `InvalidatesOwner()`,
   `InvalidatesPaths(build)` or an explicit `NoCacheInvalidation()`. A coverage spec fails on any
   write route without one.
3. **Never warm it.** Navi only warms `public` routes (see [Cache Warmer](cache-warmer.md)).

The headers, keys, invalidation semantics, garbage collection and known limits are defined in
[API Caching](architecture/caching.md).

## Open questions

_None recorded yet._
