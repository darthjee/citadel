# Backend Plan: Switch to opt-in, per-caller caching for user-scoped routes

Main plan: [plan.md](plan.md)

## Shared contracts

- **Produces the response cache headers** from the main plan's table:
  - `X-Cache-Allow` on `public`/`user-scoped` GET only;
  - `user-scoped` GET also keeps `X-Skip-Cache`;
  - HEAD, `never` and every write get only `X-Skip-Cache`.
- **Exports** `CACHE_ALLOW_HEADER` and `SKIP_CACHE_HEADER` from `backend/src/core/cache-class.ts`.
- **Produces `X-Cache-Invalidate` paths** on writes. Adds
  `organizationMembershipInvalidation(request)`, which returns
  `['/orgs.json', '/orgs/<orgId>.json']`.
- **Documents the pairing** of `DEFAULT_ACCESS_TOKEN_TTL_MS` (15 min) with the proxy's
  `PrivateCacheGcMiddleware.maxAgeSeconds` (1200, must be ≥ the TTL).

## Steps

- [01 — Invalidation audit, fail-closed](backend/01-invalidation-audit.md)
- [02 — Opt-in cache headers](backend/02-opt-in-cache-headers.md)
- [03 — Remove CacheTokenService and pair GC age with token TTL](backend/03-remove-cache-token-service.md)
- [04 — Caching and backend docs](backend/04-docs.md)

## CI Checks

- `backend`: `docker-compose run citadel_placeholder_tests npm test` (CI job: `backend_tests`)
- `backend`: `docker-compose run citadel_placeholder_tests npm run test:integration` (CI job:
  `backend_integration`)
- `backend`: `docker-compose run citadel_placeholder_tests npm run lint` (CI job: `backend_checks`)

## Notes

- Step 01 is the issue's gate: land it (and keep it green) before the header change.
- `docs/agents/specs/orgs/code_sample/backend/src/core/` is the reference, **not** a literal copy.
  It sends `X-Cache-Allow` on HEAD and drops `X-Skip-Cache` on `user-scoped`. This issue does
  neither: GET only, with the transitional header kept.
- Never run `npm`/`yarn` on the host; always go through docker-compose.
