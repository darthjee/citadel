# Backend Plan: Drop the transitional X-Skip-Cache on user-scoped responses

Main plan: [plan.md](plan.md)

## Shared contracts

After #43, `CachePolicyInterceptor` emits:

| Effective class / method | `X-Cache-Allow` | `X-Skip-Cache` | `Cache-Control` |
|---|---|---|---|
| `public`, GET | `true` | *(absent)* | `public, max-age=10` |
| `user-scoped`, GET | `true` | ***(absent)*** | `private, no-store` |
| `public` / `user-scoped`, HEAD | *(absent)* | `true` | the class's own value |
| `never` (any method), every non-GET/HEAD | *(absent)* | `true` | `no-store` |
| no class declared | *(absent)* | *(absent)* | *(absent)* |

The proxy agent restores `skip_cache_header: X-Skip-Cache` in parallel. Nothing in the backend
depends on that.

## Steps

- [01 — Drop the transitional header in the interceptor](backend/01-drop-transitional-header.md)
- [02 — Update the specs](backend/02-update-specs.md)
- [03 — Update backend-facing docs](backend/03-update-docs.md)

## CI Checks

- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn test` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)

## Notes

- The interceptor diff should be about one condition plus comments. If it grows, something else is
  being changed by accident.
- Do not touch `never`/HEAD/write behaviour, `Cache-Control` values, `CacheInvalidationInterceptor`,
  or any route's declared class.
- 300 lines per file and complexity 10 (ESLint) apply.
