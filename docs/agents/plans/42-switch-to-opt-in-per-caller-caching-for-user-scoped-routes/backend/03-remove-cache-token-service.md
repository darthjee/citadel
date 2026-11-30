# Remove CacheTokenService and pair GC age with token TTL

`CacheTokenService` has no callers. The proxy hasher derives the per-caller key from the
`access_token` cookie itself, so the service is dead code, and its docs wrongly describe it as the
source of the key.

1. Delete `backend/src/core/cache-token.service.ts` and `backend/src/core/tests/cache-token.service.spec.ts`.
2. `backend/src/app.module.ts`: remove the import, the provider entry and the mention in the module
   JSDoc ("the core JWT guard/cache-token service").
3. `backend/src/core/request-context.service.ts`: drop the `cache-token.service.ts` reference in its
   comment.
4. Check `backend/src/core/tests/app.module.spec.ts` (and any other spec) for references to the
   provider; remove them.
5. `backend/src/app.module.ts`: next to `DEFAULT_ACCESS_TOKEN_TTL_MS`, add a pairing comment like
   the existing `maxAgeSeconds` ↔ `PUBLIC_MAX_AGE_SECONDS` one. The proxy's
   `PrivateCacheGcMiddleware.maxAgeSeconds` (`proxy/*_configuration/rules/backend.php`, 1200 s)
   must stay ≥ this TTL (and ≥ `CITADEL_PLACEHOLDER_ACCESS_TOKEN_TTL_MS` when overridden); change
   them together.

## Files to Change

- `backend/src/core/cache-token.service.ts`: delete.
- `backend/src/core/tests/cache-token.service.spec.ts`: delete.
- `backend/src/app.module.ts`: remove the provider and import; add the GC/TTL pairing comment.
- `backend/src/core/request-context.service.ts`: comment cleanup.
- `backend/src/core/tests/app.module.spec.ts`: remove references, if any.
