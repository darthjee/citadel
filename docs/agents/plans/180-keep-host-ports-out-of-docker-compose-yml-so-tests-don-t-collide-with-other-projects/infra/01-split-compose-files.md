# Split the Compose files

In `docker-compose.yml`:

- Remove all seven `ports:` blocks: `citadel_placeholder_mysql`, `citadel_placeholder_app`,
  `citadel_placeholder_prod_app`, `citadel_placeholder_fe`, `citadel_placeholder_proxy`,
  `citadel_placeholder_navi` and `citadel_placeholder_phpmyadmin`.
- Give `base_build` an explicit `links: []`, overriding the link inherited from `base`, with a short
  comment saying why. The build only runs `echo done` and needs no database.
- Remove `citadel_placeholder_mysql:mysql` from the `links` of `citadel_placeholder_tests`, keep
  `mysql_test`, and update the comment above it.
- Add a short header comment: no `ports:` here, see `docker-compose.ports.yml`.

Create `docker-compose.ports.yml`, with a header comment explaining its purpose, how to request it, and
that it must not be renamed to `docker-compose.override.yml`:

```yaml
services:
  citadel_placeholder_mysql:
    ports:
      - "127.0.0.1:${CITADEL_PLACEHOLDER_MYSQL_HOST_PORT:-3306}:3306"
  citadel_placeholder_app:
    ports:
      - "127.0.0.1:3030:8080"
  citadel_placeholder_prod_app:
    ports:
      - "127.0.0.1:3030:8080"
  citadel_placeholder_fe:
    ports:
      - "127.0.0.1:3010:8080"
  citadel_placeholder_proxy:
    ports:
      - "127.0.0.1:3000:80"
  citadel_placeholder_navi:
    ports:
      - "127.0.0.1:3100:3000"
  citadel_placeholder_phpmyadmin:
    ports:
      - "127.0.0.1:3050:80"
```

In `.env.dev.sample`, add `CITADEL_PLACEHOLDER_MYSQL_HOST_PORT=3306` to the MySQL section, with a comment
saying it is the port published on the host by `docker-compose.ports.yml`.

## Files to Change
- `docker-compose.yml` — remove the port mappings and the dev database links in the test path
- `docker-compose.ports.yml` — new, port mappings only
- `.env.dev.sample` — new host port variable
