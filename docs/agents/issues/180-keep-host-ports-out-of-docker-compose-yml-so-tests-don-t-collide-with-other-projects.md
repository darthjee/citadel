# Issue: Keep host ports out of docker-compose.yml so tests don't collide with other projects

## Description

Move every host port mapping out of `docker-compose.yml` into an opt-in `docker-compose.ports.yml`, so
running tests never binds a host port and never collides with other projects on the same machine.

## Problem

A host port can only be bound once. Running the backend tests also starts the dev database
`citadel_placeholder_mysql`, which publishes `$CITADEL_PLACEHOLDER_MYSQL_PORT` (3306 by default). If
another project's container or a local MySQL uses that port, the tests fail to start, and vice versa.

The dev database is pulled in twice: `citadel_placeholder_tests` links it directly, and also depends on
`base_build`, which inherits the same link from the `base` anchor.

## Expected Behavior

- [ ] `docker-compose config` shows no published ports; with the ports file added, it shows all of
      them on `127.0.0.1`.
- [ ] With host ports 3306, 3000, 3010, 3030, 3050 and 3100 already in use, backend `yarn test` and
      `yarn test:integration`, frontend `yarn test`, and `proxy_tests` all run.
- [ ] Running the backend tests does not start `citadel_placeholder_mysql`.
- [ ] `make dev-up` serves the app at <http://localhost:3000>, with 3010 and 3030 also reachable.
- [ ] Running `make dev` or `make setup` while `make dev-up` is up does not recreate
      `citadel_placeholder_mysql`.
- [ ] Docs describe the two files and when to use each.

## Solution

Containers reach each other over the Compose network, so they don't need published ports.

- **`docker-compose.yml`**: remove every `ports:` block (mysql, app, prod_app, fe, proxy, navi,
  phpmyadmin).
- **`docker-compose.ports.yml`** (new): holds only those mappings, bound to `127.0.0.1`, with the
  same host ports as today (3000, 3010, 3030, 3050, 3100). It must not be named
  `docker-compose.override.yml`, which Compose loads automatically.
- **MySQL host port**: use `${CITADEL_PLACEHOLDER_MYSQL_HOST_PORT:-3306}`, and add the variable to
  `.env.dev.sample`. `CITADEL_PLACEHOLDER_MYSQL_PORT` then only means the port the backend connects to.
- **Dev database out of the test path**: drop the `citadel_placeholder_mysql:mysql` link from
  `citadel_placeholder_tests` (keeping `mysql_test`) **and** from `base_build` (e.g. `links: []`, or by
  moving the link out of the `base` anchor). Dropping only the first is not enough. Unit and e2e specs
  use fakes; the integration suite uses `mysql_test`.
- **`Makefile`**: `dev-up`, `dev` and `setup` pass `-f docker-compose.yml -f docker-compose.ports.yml`;
  `tests` uses the base file only. Mixing the two on the dev database makes Compose recreate it,
  restarting it and dropping its published port.
- **`.claude/scripts/check_infra.sh`**: validate the base file alone and both files combined.
- **Docs**: update `README.md`, `AGENTS.md`, `.claude/agents/infra.md`, `.claude/agents/backend.md`
  (its `citadel_placeholder_app` migration commands should pass both files),
  `docs/agents/architecture/infra.md`, `docs/agents/environment-variables.md`,
  `docs/agents/folder-structure.md` and `docs/agents/cache-warmer.md` (its `up` command for Navi now
  needs the ports file).

### Compatibility

- A plain `docker-compose up` no longer exposes the app; use `make dev-up` or pass both files.
- Ports are no longer reachable from the LAN.
- Anyone with a custom `CITADEL_PLACEHOLDER_MYSQL_PORT` as host port must move it to
  `CITADEL_PLACEHOLDER_MYSQL_HOST_PORT`.

### Out of scope

- Fixed `container_name` values, which still prevent two Citadel checkouts from running at once.
- CircleCI, which does not use these Compose files to run tests.

## Benefits

- Tests run regardless of what else is using the host's ports, and don't block other projects.
- Test runs start fewer containers.
- Development ports are no longer exposed to the local network.
