# Infra Plan: Switch to opt-in, per-caller caching for user-scoped routes

Main plan: [plan.md](plan.md)

## Shared contracts

- **Produces the proxy test container layout** that the proxy plan's rule-loading helper relies on:
  - `proxy/dev_configuration/` at `/var/www/html/test_rules/dev_configuration/`;
  - `proxy/prod_configuration/` at `/var/www/html/test_rules/prod_configuration/`;
  - in both docker-compose `proxy_tests` and CircleCI `proxy_extension_tests`.

## Implementation Steps

### Step 1 — Expose the rule files to the proxy tests

- `docker-compose.yml`, service `proxy_tests`: add read-only volumes
  `./proxy/dev_configuration:/var/www/html/test_rules/dev_configuration:ro` and
  `./proxy/prod_configuration:/var/www/html/test_rules/prod_configuration:ro`.
- `.circleci/config.yml`, job `proxy_extension_tests`: after "Copy extension into place", add a
  step that creates `/var/www/html/test_rules/` and copies `/tmp/checkout/proxy/dev_configuration/.`
  and `/tmp/checkout/proxy/prod_configuration/.` into the matching subfolders.
- Nothing else changes. `proxy_lint` already covers `proxy/`, and the runtime proxy service keeps
  mounting only `dev_configuration` at `/var/www/html/configuration/`.

### Step 2 — Deploy-time cache clear (conditional)

The issue requires the proxy cache to be cleared once when this release deploys.
`bin/deploy_frontend.sh release` swaps the whole remote directory, so if prod's `$cacheFolder`
(set in the server-side `locals.php`, not in the repo) is inside that directory, every deploy
already starts with an empty cache and there's nothing to add.

- This needs a human check on the server: the agent can't see prod's `locals.php`. Record the
  result in the PR description.
- **Only if** `$cacheFolder` is outside the release directory: add a step to the `release` job (or
  a `bin/deploy_frontend.sh` action) that empties that folder after the swap.
- In the same server check, confirm that prod's `.htaccess` (also copied from the server) routes
  every request to `index.php`, with no direct file serving or directory listing of `cache/`.

## Files to Change

- `docker-compose.yml`: `proxy_tests` volumes.
- `.circleci/config.yml`: `proxy_extension_tests` copy step; a `release` clear step only if needed.
- `bin/deploy_frontend.sh`: only if a clear action is needed.

## CI Checks

- `proxy`: `docker-compose run proxy_tests` (CI job: `proxy_extension_tests`)

## Notes

- Step 1 must land before the proxy plan's steps 02–04 can run.
- Step 2's server check (`$cacheFolder` + `.htaccess`) is a pre-merge gate the implementer can't
  complete alone. Flag it in the PR for the maintainer.
