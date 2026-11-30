# Opt-in cache headers

Port the opt-in header model from `docs/agents/specs/orgs/code_sample/backend/src/core/`, with
this issue's two deviations: `X-Cache-Allow` on **GET only**, and `user-scoped` GET **keeps** the
transitional `X-Skip-Cache`.

1. `backend/src/core/cache-class.ts`:
   - Add `export const CACHE_ALLOW_HEADER = 'X-Cache-Allow'`.
   - Rewrite the comments. `X-Cache-Allow` is the opt-in that Tent's `require_cache_header` needs.
     `X-Skip-Cache` is now only the explicit opt-out, plus the transitional marker on `user-scoped`
     GETs, which #43 drops. Old proxies honour it; the new proxy rule has no `skip_cache_header`.
   - Update the `UserScoped` enum doc: cached per caller by the proxy (keyed on the access token),
     never warmed.
2. `backend/src/core/cache-policy.interceptor.ts`. For the effective class (writes are still forced
   to `never`):
   - GET + `public`: `X-Cache-Allow`.
   - GET + `user-scoped`: `X-Cache-Allow` and `X-Skip-Cache`.
   - HEAD (any declared class): `X-Skip-Cache` only, keeping the class's `Cache-Control`.
   - `never`: `X-Skip-Cache`.

   Update the class JSDoc. It should explain the HEAD exclusion: Tent stores HEAD under its own
   method folder, which `X-Cache-Invalidate`'s nested-path scan (GET folders only) would miss.
   Drop the outdated "Tent's cache key ignores the HTTP method" wording: Tent's cache path includes
   the method. The real reason writes are forced to `never` is that only GET reads are cacheable.
3. `backend/src/core/tests/cache-policy.interceptor.spec.ts`: one case per class × GET, HEAD,
   POST/PATCH/PUT/DELETE, asserting both cache headers (present or absent) and `Cache-Control`.
   Cover error responses too (headers are set before the handler throws).
4. `backend/src/core/tests/cache-policy.coverage.spec.ts`: update the rationale comment to the
   opt-in model (an undeclared route sends neither header, so Tent never stores it).
5. E2e specs that assert "is user-scoped: X-Skip-Cache with a private Cache-Control"
   (`organization.controller.read.e2e-spec.ts` for `GET /orgs.json` and `GET /orgs/:orgId.json`,
   and `owner-scoped.e2e-spec.ts`): also assert `X-Cache-Allow: true`. Add one HEAD case on
   `/orgs.json` asserting `X-Skip-Cache` and no `X-Cache-Allow`.
   Check `auth.controller.skip-cache.e2e-spec.ts`: `never` routes must still have `X-Skip-Cache`
   and gain no `X-Cache-Allow`.

## Files to Change

- `backend/src/core/cache-class.ts`: `CACHE_ALLOW_HEADER`, comments.
- `backend/src/core/cache-policy.interceptor.ts`: opt-in header logic, JSDoc.
- `backend/src/core/tests/cache-policy.interceptor.spec.ts`: class × method matrix.
- `backend/src/core/tests/cache-policy.coverage.spec.ts`: rationale comment.
- `backend/src/auth/tests/organization.controller.read.e2e-spec.ts`: `X-Cache-Allow` assertions
  and the HEAD case.
- `backend/src/auth/tests/owner-scoped.e2e-spec.ts`: `X-Cache-Allow` assertions.
- `backend/src/auth/tests/auth.controller.skip-cache.e2e-spec.ts`: assert no `X-Cache-Allow` (only
  if not already implied).
