# Admin authorization

Part of the [Auth module](../auth.md).

Routes (or whole controllers) requiring an admin account are annotated `@AdminOnly()`
(`core/access/admin-only.decorator.ts`), enforced by the global `AdminGuard` (`core/access/admin.guard.ts`),
registered as an `APP_GUARD` right after `JwtGuard`. `AdminGuard` never re-verifies the JWT — it
just reads `isAdmin` off `request.user`, which `JwtGuard` builds from the session's **DB row**
on every request, so a demoted admin gets `403` on their next request, not after the
access-token TTL. Routes
without `@AdminOnly()` metadata are unaffected. An unauthenticated request already gets `401`
from `JwtGuard`; `@AdminOnly()` plus an authenticated non-admin gets `403` from `AdminGuard`.
`@AdminOnly()` and `@Public()` on the same route are contradictory — `@Public()` skips `JwtGuard`,
leaving `request.user` unset, which `AdminGuard` treats as forbidden.

`isAdmin` is exposed on the `user` object returned by `login`/`register`/`refresh`, and on
`/auth/status.json`'s response — see "Routes" above — so the frontend can gate admin-only UI
(e.g. the user-lookup/recovery-link tool, `AdminController`) without decoding the `httpOnly`
access-token cookie itself.

**First admin**: there is no admin-provisioning endpoint or CLI. Promote an account manually,
directly against the database:

```sql
UPDATE auth_users SET is_admin = true WHERE username = '<username>';
```
