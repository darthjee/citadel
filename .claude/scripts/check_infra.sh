#!/usr/bin/env bash
set -euo pipefail
set -x

# No dedicated CI job or local lint/test command exists for infra changes — they're only
# verified via tag-triggered release jobs (see docs/agents/contributing.md's CI Checks table).
# This is a sanity check only, not a substitute for that.
docker-compose -f docker-compose.yml config --quiet
docker-compose -f docker-compose.yml -f docker-compose.ports.yml config --quiet

# The base file is what tests run with, so it must not publish any host port: mappings belong in
# docker-compose.ports.yml. The config output is never printed, as it includes `.env` values.
# (`grep -q` is avoided: its early exit would break the pipe and, with pipefail, hide the match.)
if docker-compose -f docker-compose.yml config | grep -E '^[[:space:]]+published:' >/dev/null; then
  echo "docker-compose.yml publishes host ports; move them to docker-compose.ports.yml" >&2
  exit 1
fi
