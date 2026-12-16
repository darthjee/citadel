# Update the Makefile and infra check

In the `Makefile`, define one variable and use it in `setup`, `dev` and `dev-up`:

```make
# Development targets publish host ports; tests use docker-compose.yml alone and publish none.
COMPOSE_DEV=docker-compose -f docker-compose.yml -f docker-compose.ports.yml
```

Leave `tests` on plain `docker-compose`.

In `.claude/scripts/check_infra.sh`, validate both the base file alone and the two files combined, with
`config --quiet`. Also fail if the base file publishes a port, for example by checking that
`docker-compose config` prints no `published:` line, so a `ports:` block cannot slip back in.

## Files to Change
- `Makefile` — `setup`, `dev` and `dev-up` use both files
- `.claude/scripts/check_infra.sh` — validate both combinations and guard against published ports
