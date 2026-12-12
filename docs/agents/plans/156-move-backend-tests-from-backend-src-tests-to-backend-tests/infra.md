# Infra Plan: Move backend tests from `backend/src/tests/` to `backend/tests/`

Main plan: [plan.md](plan.md)

## Shared contracts

- Backend test code moves to `backend/tests/` (in the builder stage: `/home/node/app/tests`). It is not needed after `yarn build`, which compiles only `src/` to `dist/`.

## Implementation Steps

### Step 1 — Strip the new test root from the production image

In the builder stage, replace `RUN rm -rf src/tests` with `RUN rm -rf tests`, so the final image (which copies `/home/node/app/` from the builder) contains no test code.

### Step 2 — Check the rest of the infra for the old path

Confirm nothing else in `docker-compose.yml`, `dockerfiles/` or `.circleci/config.yml` references `backend/src/tests` (current grep: only the Dockerfile line). CI jobs (`backend_tests`, `backend_integration`, `backend_checks`) run `yarn coverage` / `yarn test:integration` / `yarn lint` and need no change.

## Files to Change

- `dockerfiles/production_citadel_placeholder/Dockerfile` — `rm -rf src/tests` → `rm -rf tests`.

## CI Checks

- Production image build (release chain) — verify locally with `docker-compose build citadel_placeholder_prod_app` (or the equivalent prod build service) and check that `/home/node/app/tests` and `/home/node/app/src/tests` are absent.

## Notes

- If the production build is not exercised in PR CI, verify it manually as above.
