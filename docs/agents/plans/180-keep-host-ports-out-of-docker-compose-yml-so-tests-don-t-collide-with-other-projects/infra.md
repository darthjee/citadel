# Infra Plan: Keep host ports out of docker-compose.yml so tests don't collide with other projects

Main plan: [plan.md](plan.md)

## Overview
Tests use only `docker-compose.yml`, which publishes nothing. Development (`dev-up`, `dev`, `setup`)
adds `docker-compose.ports.yml`, which holds all the port mappings, bound to `127.0.0.1`.

## Context
Two behaviors, confirmed with a throwaway Compose project of the same shape, drive the design:

- Removing the dev database link from `citadel_placeholder_tests` alone does not keep the database from
  starting: `base_build`, a dependency of the tests, inherits the link from the `base` anchor. With
  `base_build`'s links emptied too, only the test database starts.
- Running a service with the base file alone while the dev database is up with the ports file makes
  Compose **recreate** the database without its port. Development commands must therefore all use the
  same pair of files.

## Steps

- [01 — Split the Compose files](infra/01-split-compose-files.md)
- [02 — Update the Makefile and infra check](infra/02-update-makefile-and-check.md)
- [03 — Update the docs](infra/03-update-docs.md)

## CI Checks
No CI job covers these files on a PR. Verify locally:

- `.claude/scripts/check_infra.sh`
- `docker-compose run --rm citadel_placeholder_tests yarn test` and `... yarn test:integration`, then
  check with `docker ps` that the run did not start `citadel_placeholder_mysql`. Run these with the
  host ports occupied, to prove nothing is published.
- `docker-compose run --rm citadel_placeholder_fe yarn test` and `docker-compose run --rm proxy_tests`
- `make dev-up`, then open <http://localhost:3000>. With it running, run `make setup` and check that
  the `citadel_placeholder_mysql` container id does not change.

## Notes
- `container_name` values are fixed, so stop containers from other Citadel checkouts before verifying.
  Changing those names is out of scope.
- Do not stop or remove containers that belong to other projects while verifying.
- `docker-compose run` does not publish the ports of the service it runs, only those of the
  dependencies it starts, so `make dev` does not conflict with port 3030 of a running app.
- `scripts/init_project.sh` renames placeholders in every tracked file, so it already covers the new
  Compose file.
- Existing `.env` files keep working: the new variable defaults to 3306. Only a custom host port in
  `CITADEL_PLACEHOLDER_MYSQL_PORT` has to be moved by hand.
