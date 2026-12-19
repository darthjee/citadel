# Proxy Plan: Move core source files and specs into areas: cache, origin

Main plan: [plan.md](plan.md)

## Shared contracts

- `backend` moves `backend/src/core/cache-class.ts` to `backend/src/core/cache/cache-class.ts`.

## Implementation Steps

### Step 1 — Update the path comments
In the "Paired constants" comment (line 27) of both rule files, replace `backend/src/core/cache-class.ts` with `backend/src/core/cache/cache-class.ts`. Change nothing else: no rule or value changes.

## Files to Change
- `proxy/dev_configuration/rules/backend.php` — path in a comment
- `proxy/prod_configuration/rules/backend.php` — path in a comment

## CI Checks
- `proxy/`: `docker-compose run --rm proxy_lint` (CI job: `proxy_lint`)
- `proxy/`: `docker-compose run --rm proxy_tests` (CI job: `proxy_extension_tests`)

## Notes
- Keep the two files' comments identical.
