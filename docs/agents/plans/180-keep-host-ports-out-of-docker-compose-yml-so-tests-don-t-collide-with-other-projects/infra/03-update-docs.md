# Update the docs

Describe the current behavior only, without citing the issue or PR.

`docs/agents/architecture/infra.md` holds the full explanation: what each file is for, which commands use
which, why development commands must not mix them, and the host port variable. The other files get a
short mention or a link.

## Files to Change
- `docs/agents/architecture/infra.md` — new section on the two files; in "Integration test database",
  `citadel_placeholder_tests` no longer links the dev `mysql`
- `docs/agents/environment-variables.md` — add `CITADEL_PLACEHOLDER_MYSQL_HOST_PORT` as a local-only
  variable
- `docs/agents/folder-structure.md` — add `docker-compose.ports.yml` to the root files
- `docs/agents/cache-warmer.md` — the Navi `up` command passes both files
- `docs/agents/contributing.md` — add `docker-compose.ports.yml` to the CI checks table row that lists
  `docker-compose.yml`
- `README.md` — file tree, and a note that ports are published only by the development targets, on
  `127.0.0.1`
- `AGENTS.md` — note that tests publish no ports and that `make dev-up` adds the ports file
- `.claude/agents/infra.md` — scope list and services table
- `.claude/agents/backend.md` — the two `citadel_placeholder_app` migration commands pass both files
