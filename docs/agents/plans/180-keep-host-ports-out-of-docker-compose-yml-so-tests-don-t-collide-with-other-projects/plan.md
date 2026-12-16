# Plan: Keep host ports out of docker-compose.yml so tests don't collide with other projects

Issue: [180-keep-host-ports-out-of-docker-compose-yml-so-tests-don-t-collide-with-other-projects.md](../../issues/180-keep-host-ports-out-of-docker-compose-yml-so-tests-don-t-collide-with-other-projects.md)

## Overview
Move every host port mapping into an opt-in `docker-compose.ports.yml`, take the dev database out of
the backend test path, and point the development Makefile targets at both Compose files.

See [infra.md](infra.md) for the full plan.
