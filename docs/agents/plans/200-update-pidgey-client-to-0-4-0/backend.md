# Plan: Update pidgey-client to 0.4.0

Issue: [200-update-pidgey-client-to-0-4-0.md](../../issues/200-update-pidgey-client-to-0-4-0.md)

## Overview
Bump the backend's pinned `pidgey-client` from `0.2.0` to `0.4.0`, with its smoke spec and documentation.

## Context
The `send` types, the Node.js requirement and the dependencies are unchanged in `0.4.0`, so no change under `backend/src/pidgey/` is expected. The `application` option is out of scope.

## Implementation Steps

### Step 1 — Bump the dependency and the smoke spec
Run `docker-compose run --rm citadel_placeholder_tests yarn add --exact pidgey-client@0.4.0`, so `package.json` and `yarn.lock` change together. Check that the pin has no range prefix and that no unrelated lock entry changed. Then expect `VERSION` to be `0.4.0` in the smoke spec and run the CI checks below.

### Step 2 — Update the module documentation
In the "Dependency" section of `docs/agents/modules/pidgey.md`, change the pinned version to `0.4.0`.

## Files to Change
- `backend/package.json` — pin `pidgey-client` to `0.4.0`.
- `backend/yarn.lock` — updated by the package manager.
- `backend/tests/pidgey/pidgey-client.spec.ts` — expect `VERSION` `0.4.0`.
- `docs/agents/modules/pidgey.md` — new pinned version.

## CI Checks
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn coverage`
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn lint`
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn build`

## Notes
- `0.4.0` was published on 2026-12-27. The registry lists no `0.3.0`, although the client guide names it as the release that added `application`.
