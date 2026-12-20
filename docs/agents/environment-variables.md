# Environment Variables

Every environment variable Citadel Placeholder's production deployment needs, gathered from what the code
actually reads (not just what's documented elsewhere) — grep the `Source` column if in doubt.
Local dev's equivalent is `.env.dev.sample` (copied to `.env` by `make setup`); nothing here
should drift from that file without a reason noted below. Real `.env.prod` / CircleCI project
variables are never committed (`.gitignore`) — this doc is the map for filling them in.

## 1. Backend application runtime

Set on the backend host (Render service env vars in the real deployment; `.env.prod` when
running `citadel_placeholder_prod_app` locally to sanity-check the production image).

| Variable | Status | Purpose | Source |
|---|---|---|---|
| `CITADEL_PLACEHOLDER_SECRET_KEY` | **Consumed** | The current secret key. Signs every new JWT access token, and is the first secret handed to `cookie-parser` (no cookie is signed today, so this is dormant). Must be a long random value in production — the dev sample ships an intentionally insecure placeholder. See "Rotating `CITADEL_PLACEHOLDER_SECRET_KEY`" below. | `backend/src/core/access/secret-keys.ts`, `backend/src/app.module.ts`, `backend/src/main.ts` |
| `CITADEL_PLACEHOLDER_PREVIOUS_SECRET_KEYS` | **Consumed**, optional | Comma-separated list of retired secret keys, still accepted when verifying JWT access tokens (tried after the current key, in order) and passed to `cookie-parser` after the current key. Never used to sign anything. Entries are trimmed; blanks, duplicates and any entry equal to `CITADEL_PLACEHOLDER_SECRET_KEY` are dropped. Defaults to empty. | `backend/src/core/access/secret-keys.ts`, `backend/src/core/access/jwt.guard.ts`, `backend/src/main.ts` |
| `CITADEL_PLACEHOLDER_ACCESS_TOKEN_TTL_MS` | **Consumed**, optional | Access-token lifetime, in milliseconds. Drives both the signed JWT's `signOptions.expiresIn` (`app.module.ts`, converted to seconds for `jsonwebtoken`) and the `access_token` cookie's `maxAge` (`session/auth-response.ts`, used as-is), so the two always agree. Defaults to `900000` (15 minutes) when unset. Paired with the proxy: `PrivateCacheGcMiddleware`'s `maxAgeSeconds` (`proxy/*_configuration/rules/backend.php`, `1200` s) must stay greater than or equal to this lifetime, so raise it too before setting this above 20 minutes (see [API Caching](architecture/caching.md#garbage-collection)). | `backend/src/app.module.ts`, `backend/src/auth/session/auth-response.ts` |
| `CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_TTL_MS` | **Consumed**, optional | How long a device-authorization request (`POST /auth/authorization-requests.json`) stays pollable before lazily flipping to `expired`, in milliseconds. Defaults to `3600000` (1 hour) when unset. | `backend/src/auth/device-authorization/authorization-request.service.ts` |
| `CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_CREATE_LIMIT` | **Consumed**, optional | Per-IP/per-username request count allowed within the sliding window before `create` is throttled. Defaults to `5`. | `backend/src/auth/device-authorization/authorization-request-abuse-guard.service.ts` |
| `CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_CREATE_WINDOW_MS` | **Consumed**, optional | Sliding window (milliseconds) the `create` rate limit above counts requests over. Defaults to `60000` (1 minute). | `backend/src/auth/device-authorization/authorization-request-abuse-guard.service.ts` |
| `CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_MAX_OPEN_PER_USER` | **Consumed**, optional | Cap on a resolved user's simultaneous `open` authorization requests; the oldest is evicted (flipped to `expired`) to make room for a new one rather than rejecting it. Defaults to `5`. | `backend/src/auth/device-authorization/authorization-request-abuse-guard.service.ts` |
| `CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_AUTHORIZE_MAX_ATTEMPTS` | **Consumed**, optional | Consecutive wrong-password `authorize` attempts, per request row, that trip the cool-off lockout. Defaults to `5`. | `backend/src/auth/device-authorization/authorization-request-abuse-guard.service.ts` |
| `CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_AUTHORIZE_LOCK_MS` | **Consumed**, optional | Cool-off duration (milliseconds) once the max-attempts threshold above is reached. Defaults to `300000` (5 minutes). | `backend/src/auth/device-authorization/authorization-request-abuse-guard.service.ts` |
| `CITADEL_PLACEHOLDER_ACCOUNT_EDIT_MAX_ATTEMPTS` | **Consumed**, optional | Consecutive failed `PATCH /auth/account.json` attempts (wrong current password, duplicate username/email), per user, that trip the cool-off lockout. Defaults to `5`. | `backend/src/auth/account/account-edit-abuse-guard.service.ts` |
| `CITADEL_PLACEHOLDER_ACCOUNT_EDIT_LOCK_MS` | **Consumed**, optional | Cool-off duration (milliseconds) once the max-attempts threshold above is reached. Defaults to `300000` (5 minutes). | `backend/src/auth/account/account-edit-abuse-guard.service.ts` |
| `CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_LIMIT` | **Consumed**, optional | Requests to `POST /auth/recover.json` allowed per client IP and, separately, per normalized email within the sliding window before further requests are throttled (still `200 { sent: true }`, but no token and no email). Defaults to `5`. | `backend/src/auth/password-recovery/password-recovery-abuse-guard.service.ts` |
| `CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_WINDOW_MS` | **Consumed**, optional | Sliding window (milliseconds) the `recover.json` rate limit above counts requests over. Defaults to `900000` (15 minutes). | `backend/src/auth/password-recovery/password-recovery-abuse-guard.service.ts` |
| `CITADEL_PLACEHOLDER_AUTH_CLEANUP_CRON` | **Consumed**, optional | Cron expression for the scheduled cleanup of stale auth rows (`AuthCleanupService`). Defaults to hourly (`CronExpression.EVERY_HOUR`, `0 0-23/1 * * *`: minute 0 of every hour) when unset or blank. `off` (case-insensitive) disables the job. An invalid expression makes boot fail. Each run is a set of idempotent `DELETE ... WHERE` statements, so overlapping runs across instances are harmless. | `backend/src/auth/cleanup/auth-cleanup.service.ts` |
| `CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_REQUEST_RETENTION_MS` | **Consumed**, optional | Retention (milliseconds) of `auth_password_recovery_requests` rows: rows whose `created_at` is older are deleted by the cleanup job. Never shorter than `CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_WINDOW_MS`: the larger of the two applies, so a row the rate limit still counts is never deleted. Defaults to `604800000` (7 days). A value that is not a positive number (zero, negative, blank or non-numeric) falls back to the default. | `backend/src/auth/cleanup/auth-cleanup.service.ts` |
| `CITADEL_PLACEHOLDER_PASSWORD_RESET_TOKEN_RETENTION_MS` | **Consumed**, optional | Retention (milliseconds) of `auth_password_reset_tokens` rows: rows whose `expires_at` or `used_at` is older are deleted by the cleanup job. Defaults to `604800000` (7 days). A value that is not a positive number (zero, negative, blank or non-numeric) falls back to the default. | `backend/src/auth/cleanup/auth-cleanup.service.ts` |
| `CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_RETENTION_MS` | **Consumed**, optional | Retention (milliseconds) of `auth_authorization_requests` rows: rows in a final state (`denied`, `logged`, `expired`) or past `expires_at`, whose `created_at` is older, are deleted by the cleanup job. `open`/`approved` rows that have not expired are never deleted. Never shorter than `CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_CREATE_WINDOW_MS`: the larger of the two applies. Defaults to `604800000` (7 days). A value that is not a positive number (zero, negative, blank or non-numeric) falls back to the default. | `backend/src/auth/cleanup/auth-cleanup.service.ts` |
| `CITADEL_PLACEHOLDER_REFRESH_TOKEN_RETENTION_MS` | **Consumed**, optional | Retention (milliseconds) of `auth_refresh_tokens` rows: rows whose `expires_at` is older are deleted by the cleanup job. Unexpired rows, revoked or not, are kept. Defaults to `604800000` (7 days). A value that is not a positive number (zero, negative, blank or non-numeric) falls back to the default. | `backend/src/auth/cleanup/auth-cleanup.service.ts` |
| `CITADEL_PLACEHOLDER_ACCOUNT_EDIT_LOCKOUT_RETENTION_MS` | **Consumed**, optional | Retention (milliseconds) of `auth_account_edit_lockouts` rows: rows not locked (`locked_until` null or past) whose `updated_at` is older are deleted by the cleanup job, which resets that user's failed-attempt count. An active lock is never deleted. Defaults to `604800000` (7 days). A value that is not a positive number (zero, negative, blank or non-numeric) falls back to the default. Never shorter than `86400000` (1 day): a smaller positive value is raised to 1 day, so a cleanup run cannot keep resetting the failed-attempt counter. | `backend/src/auth/cleanup/auth-cleanup.service.ts` |
| `CITADEL_PLACEHOLDER_USER_APPROVAL_REQUIRED` | **Consumed**, optional | `'true'` makes new self-registrations start `pending` until an admin approves them; anything else (default) starts them `approved`. Boot-time only; never changes existing users and never disables the `approved` requirement. See [User approval](modules/auth/user-approval.md#configuration). | `backend/src/auth/account/user-approval.config.ts`, `backend/src/auth/auth.module.ts` |
| `NODE_ENV` | **Consumed**, set to `production` in production | Read only by the CORS resolver: when exactly `production`, a `*` entry in `CITADEL_PLACEHOLDER_ALLOWED_ORIGINS` fails boot. The guard fails open — if it is unset or mistyped (`prod`), a `*` is accepted and reflects any origin with credentials — so production deployments must set `NODE_ENV=production`. Nothing else depends on it — the access-token cookie is always `Secure`/`httpOnly`/`SameSite=Strict` regardless of environment. | `backend/src/core/origin/cors-config.ts` |
| `PORT` | **Consumed**, optional | Port the Nest HTTP server listens on (defaults to `8080`). Render injects its own `PORT` automatically — only set this explicitly for other hosts. | `backend/src/main.ts` |
| `CITADEL_PLACEHOLDER_MYSQL_HOST` | **Consumed** | Production MySQL connection. | `backend/src/database/data-source.ts`, `backend/src/app.module.ts` |
| `CITADEL_PLACEHOLDER_MYSQL_PORT` | **Consumed** | ditto | `backend/src/database/data-source.ts`, `backend/src/app.module.ts` |
| `CITADEL_PLACEHOLDER_MYSQL_USER` | **Consumed** | ditto | `backend/src/database/data-source.ts`, `backend/src/app.module.ts` |
| `CITADEL_PLACEHOLDER_MYSQL_PASSWORD` | **Consumed** | ditto | `backend/src/database/data-source.ts`, `backend/src/app.module.ts` |
| `CITADEL_PLACEHOLDER_MYSQL_NAME` | **Consumed** | ditto | `backend/src/database/data-source.ts`, `backend/src/app.module.ts` |
| `CITADEL_PLACEHOLDER_TEST_MYSQL_HOST` | **Consumed**, integration suite only | Host of the throwaway MySQL database used by `yarn test:integration` (`mysql_test` in docker-compose, `127.0.0.1` in CircleCI's `backend_integration`). Never read by `data-source.ts`, `AppModule`, `yarn test` or `yarn coverage`. | `backend/tests/database/integration/` |
| `CITADEL_PLACEHOLDER_TEST_MYSQL_PORT` | **Consumed**, integration suite only | ditto (`3306`) | `backend/tests/database/integration/` |
| `CITADEL_PLACEHOLDER_TEST_MYSQL_USER` | **Consumed**, integration suite only | ditto (`citadel_placeholder`) | `backend/tests/database/integration/` |
| `CITADEL_PLACEHOLDER_TEST_MYSQL_PASSWORD` | **Consumed**, integration suite only | ditto (`citadel_placeholder`) | `backend/tests/database/integration/` |
| `CITADEL_PLACEHOLDER_TEST_MYSQL_NAME` | **Consumed**, integration suite only | ditto (`citadel_placeholder_test`) | `backend/tests/database/integration/` |
| `CITADEL_PLACEHOLDER_DEMO_PASSWORD` | **Consumed**, dev/seed-only | Password for the `demo` user seeded by the demo-seed migration. Falls back to a non-working placeholder (`citadel-placeholder-demo-placeholder`) if unset, so the real dev password only exists in `.env`/`.env.dev.sample`, never in source. | `backend/src/database/migrations/20260824120004-auth-seed-demo-user.ts` |
| `CITADEL_PLACEHOLDER_ALLOWED_ORIGINS` | **Consumed**, optional | Credentialed CORS allowlist (`credentials: true`), resolved once at boot. Comma-separated list of bare origins — `scheme://host[:port]`, `http`/`https` only, no path, query, fragment or trailing slash (e.g. `https://app.example.com,http://localhost:3000`); whitespace is trimmed, empty entries are rejected. Takes precedence over `FRONTEND_BASE_URL`. `*` (must be the sole entry) reflects any request origin and is dev-only — boot fails with it when `NODE_ENV=production`. Any malformed entry fails boot with an error naming the variable and the entry. When both this and `FRONTEND_BASE_URL` are unset/blank, CORS stays disabled (same-origin only). The same resolved list also defines the origins `OriginGuard` trusts for cross-site `POST`/`PUT`/`PATCH`/`DELETE` (CSRF) — see `docs/agents/architecture/security/csrf.md` — so adding an origin here is a trust change, not just a CORS tweak. | `backend/src/core/origin/cors-config.ts`, `backend/src/core/origin/origin.guard.ts`, `backend/src/main.ts` |
| `FRONTEND_BASE_URL` | **Consumed** | Base URL for password-reset links, and the CORS allowlist fallback: when `CITADEL_PLACEHOLDER_ALLOWED_ORIGINS` is unset/blank, CORS allows only this URL's origin (path dropped), and `OriginGuard` trusts that same origin for CSRF. An unparseable or non-http(s) value fails boot. | `backend/src/auth/password-recovery/password-reset.service.ts`, `backend/src/core/origin/cors-config.ts`, `backend/src/core/origin/origin.guard.ts` |
| `CITADEL_PLACEHOLDER_EMAILS_ENABLED` | **Consumed**, optional | Master toggle; `'true'` enables outbound sending, anything else (default) disables it (log-and-skip). | `backend/src/mail/mail.config.ts`, `backend/src/mail/mail.module.ts` |
| `CITADEL_PLACEHOLDER_EMAIL_HOST` | **Consumed** (required when enabled with method `native`) | SMTP host. Boot throws if enabled with `native` and without it. Ignored for other methods. | `backend/src/mail/mail.config.ts` |
| `CITADEL_PLACEHOLDER_EMAIL_PORT` | **Consumed**, optional | SMTP port; defaults to `587`. `465` ⇒ implicit TLS (`secure`); other ports ⇒ STARTTLS when `CITADEL_PLACEHOLDER_EMAIL_USE_TLS`. `native` only; ignored for other methods. | `backend/src/mail/mail.config.ts` |
| `CITADEL_PLACEHOLDER_EMAIL_USER` | **Consumed**, optional | SMTP auth username. `auth` is sent only when both user and password are set. `native` only; ignored for other methods. | `backend/src/mail/mail.config.ts` |
| `CITADEL_PLACEHOLDER_EMAIL_PASSWORD` | **Consumed**, optional | SMTP auth password. `native` only; ignored for other methods. | `backend/src/mail/mail.config.ts` |
| `CITADEL_PLACEHOLDER_EMAIL_USE_TLS` | **Consumed**, optional | Forces a STARTTLS upgrade on non-465 ports. Defaults to `true`. `CITADEL_PLACEHOLDER_EMAIL_USE_TLS=false` is ignored (STARTTLS still required) when SMTP credentials are configured. `native` only; ignored for other methods. | `backend/src/mail/mail.config.ts` |
| `CITADEL_PLACEHOLDER_EMAIL_FROM` | **Consumed** (required when enabled with method `native`) | Default `From:` address. Must be one the SMTP server is authorized to send as (SPF/DKIM). Ignored for other methods: `pidgey` drops `from` because the sender is decided by the Pidgey SMTP connection. | `backend/src/mail/mail.config.ts` |
| `CITADEL_PLACEHOLDER_EMAIL_TIMEOUT_MS` | **Consumed**, optional | Bounds nodemailer's connection/greeting/socket timeouts. Defaults to `10000`. `native` only; ignored for other methods. | `backend/src/mail/mail.config.ts` |
| `CITADEL_PLACEHOLDER_EMAIL_METHOD` | **Consumed**, optional | Selects the `EmailMethod` `MailService#sendEmail` delivers through: `native` (the nodemailer SMTP transport, the default) or `pidgey` (see [`modules/pidgey.md`](modules/pidgey.md)). Boot throws if set to an unregistered name. Setups that do not set it, or that omit the Pidgey variables, keep working unchanged. | `backend/src/mail/mail.config.ts` |
| `CITADEL_PLACEHOLDER_PIDGEY_BASE_URL` | **Consumed** (required when enabled with method `pidgey`) | Base URL of the Pidgey service. Must be an absolute `https://` URL with a non-empty host; a path prefix is allowed. Credentials (`@`), a query string (`?`), a fragment (`#`), whitespace and control characters are rejected. There is no `http://` escape hatch, not even for loopback. Read only when `CITADEL_PLACEHOLDER_EMAILS_ENABLED=true` and `CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey`; otherwise ignored. Blank counts as unset. An invalid value makes boot throw, naming the variable. | `backend/src/pidgey/pidgey.config.ts` |
| `CITADEL_PLACEHOLDER_PIDGEY_TOKEN` | **Consumed** (required when enabled with method `pidgey`) | Pidgey API token. Any non-blank value. **Secret**: never logged and never part of an error message. Read only when `CITADEL_PLACEHOLDER_EMAILS_ENABLED=true` and `CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey`; otherwise ignored. Blank counts as unset. A missing value makes boot throw, naming the variable. | `backend/src/pidgey/pidgey.config.ts` |
| `CITADEL_PLACEHOLDER_PIDGEY_TIMEOUT_MS` | **Consumed**, optional | Pidgey request timeout in milliseconds: an integer from `1` to `2147483647`. Defaults to `10000`. Read only when `CITADEL_PLACEHOLDER_EMAILS_ENABLED=true` and `CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey`; otherwise ignored. Blank counts as unset. An invalid value makes boot throw, naming the variable. | `backend/src/pidgey/pidgey.config.ts` |
| `CITADEL_PLACEHOLDER_PIDGEY_MAX_RETRIES` | **Consumed**, optional | Pidgey client retry count: an integer from `0` to `5`. Defaults to `1`. Read only when `CITADEL_PLACEHOLDER_EMAILS_ENABLED=true` and `CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey`; otherwise ignored. Blank counts as unset. An invalid value makes boot throw, naming the variable. | `backend/src/pidgey/pidgey.config.ts` |
| `CITADEL_PLACEHOLDER_PIDGEY_INTEGRATION` | **Consumed**, optional | Slug of the Pidgey integration (one of the API token's linked integrations) to send through. Sent as the `integration` field of every `pidgey-client` `send()` call, and omitted from the payload when unset, in which case Pidgey uses the usable integration with the lowest id. Trimmed; blank counts as unset. There is no local format check and no boot-time existence check: a malformed slug fails at send time with `VALIDATION_FAILED` and an unknown one with `UNKNOWN_INTEGRATION`. Read only when `CITADEL_PLACEHOLDER_EMAILS_ENABLED=true` and `CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey`; otherwise ignored. | `backend/src/pidgey/pidgey.config.ts` |
| `CITADEL_PLACEHOLDER_LOG_LEVEL` | **Consumed**, optional | Log-level threshold (`debug`/`info`/`warn`/`error`) for the Core logger service; defaults to `info` when unset. | `backend/src/core/logging/logger.service.ts` |

**Device-authorization tuning — undocumented-but-defaulted in dev.** None of the six
`CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_*` variables above (TTL plus the five rate-limit/cap/cool-off keys)
are set in `.env.dev.sample` — local dev runs entirely on their code-level defaults (see each
row above). Set them explicitly only if a deployment needs different tuning.

### Rotating `CITADEL_PLACEHOLDER_SECRET_KEY`

Keys must not contain commas, and must not have leading or trailing whitespace. Entries in
`CITADEL_PLACEHOLDER_PREVIOUS_SECRET_KEYS` are trimmed, so a padded key would no longer match the value
that signed the old tokens.

**Routine rotation (zero downtime).** Use this only when the old key is *not* suspected to be
compromised:

1. Generate a new long random key.
2. Deploy with `CITADEL_PLACEHOLDER_SECRET_KEY=<new>` and `CITADEL_PLACEHOLDER_PREVIOUS_SECRET_KEYS=<old>`. New access
   tokens are signed with `<new>`; tokens already issued with `<old>` keep verifying.
3. Wait at least `CITADEL_PLACEHOLDER_ACCESS_TOKEN_TTL_MS` (default 15 minutes), counted from the moment
   *every* backend instance runs the new config (instances still on the old config keep signing
   with `<old>`), so every access token signed with `<old>` has expired.
4. Deploy again with `<old>` removed from `CITADEL_PLACEHOLDER_PREVIOUS_SECRET_KEYS`.

If Citadel Placeholder runs several backend instances behind a rolling deploy, old instances would reject tokens signed with `<new>` during the rollout. Use three
phases instead: (a) `CITADEL_PLACEHOLDER_SECRET_KEY=<old>`, `CITADEL_PLACEHOLDER_PREVIOUS_SECRET_KEYS=<new>`; (b)
`CITADEL_PLACEHOLDER_SECRET_KEY=<new>`, `CITADEL_PLACEHOLDER_PREVIOUS_SECRET_KEYS=<old>`; (c) remove `<old>`.

**Compromised key.** Do not list the leaked key in `CITADEL_PLACEHOLDER_PREVIOUS_SECRET_KEYS`, because
anyone holding it could keep forging access tokens until it is removed. Deploy the new
`CITADEL_PLACEHOLDER_SECRET_KEY` with the old key dropped entirely. Every outstanding access token is
rejected at once. Clients recover through the refresh flow, because refresh tokens do not
depend on the key.

Side effects (both variants):

- Refresh tokens are random values stored as SHA-256 hashes and do not depend on the key, so
  they are unaffected.

### Local-only: dev database host port

Read by Docker Compose, never by the application, and not needed in production.

| Variable | Purpose | Source |
|---|---|---|
| `CITADEL_PLACEHOLDER_MYSQL_HOST_PORT` | Host port (on `127.0.0.1`) published for the dev database. Defaults to `3306`. Independent of `CITADEL_PLACEHOLDER_MYSQL_PORT`, the port the backend connects to. See [Compose files and host ports](architecture/infra.md#compose-files-and-host-ports). | `docker-compose.ports.yml` |

## 2. Proxy (production)

The production Tent proxy needs **no environment variables** — its config comes entirely from
`proxy/prod_configuration/locals.php` (real file gitignored; `locals.php.sample` is the
committed template), which is generated directly on the SSH host, not read from `.env.prod`.
`FRONTEND_DEV_MODE` only matters in `proxy/dev_configuration/` (local dev's Vite-vs-static
toggle) — don't look for a production equivalent, there isn't one.

## 3. Cache warmer (Navi)

Used by the `citadel_placeholder_navi` compose service and the CI `warm-up-cache`/`wake-navi` jobs (see
`docs/agents/cache-warmer.md`):

| Variable | Purpose | Source |
|---|---|---|
| `CITADEL_PLACEHOLDER_PRODUCTION_URL` | Base URL Navi warms requests against. | `navi/resources/clients.yml`, `docker-compose.yml` |
| `NAVI_NAMEPACE` | Navi cache namespace. | `navi/resources/clients.yml`, `scripts/warm_navi_cache.sh` |
| `NAVI_PORT` | Port Navi's own web UI listens on locally (`3100` in dev). | `navi/navi_config.yaml`, `docker-compose.yml` |

## 4. CircleCI project variables (deploy pipeline)

Not part of any `.env` file — set directly in CircleCI's project (or org) settings, consumed as
plain shell env vars by `scripts/`/`bin/` during CI jobs. `.circleci/config.yml`'s release chain
(`build-and-release`, `upload_proxy_files`, `copy_proxy_configuration`, `upload_extension`,
`upload_fe_files`, `release`), gated to semver tag pushes, requires every variable below. The
template's own CircleCI project points these variables at a test Render service and SSH host;
projects derived from the template point them at their own servers.

| Variable | Purpose | Used by |
|---|---|---|
| `DOCKER_ID_USER` | Docker Hub namespace for pushed images (frontend/proxy only — the backend image is never published, see `docs/agents/architecture/backend.md`). | `bin/image.sh` |
| `DOCKER_HUB_USERNAME` / `DOCKER_HUB_PASSWORD` | Docker Hub login for pushing images. | `bin/image.sh` |
| `RENDER_API_KEY` | Authenticates Render API calls (trigger/watch deploys). | `scripts/render.sh` |
| `RENDER_SERVICE_NAME` | Which Render service to deploy (defaults to `citadel-placeholder`). | `scripts/render.sh` |
| `SSH_PRIVATE_KEY` | SSH key for the proxy/static-asset deploy host. | `bin/deploy_frontend.sh` |
| `SSH_HOST` / `SSH_PORT` / `SSH_USER` | ditto | `bin/deploy_frontend.sh` |
| `SSH_REMOTE_DIR` | Live path on the deploy host, atomically swapped on release. | `bin/deploy_frontend.sh` |
| `SSH_REMOTE_TEMP_DIR` | Workspace-scoped staging path before the atomic swap. | `bin/deploy_frontend.sh` |
| `NAVI_URL` | Navi server URL for cache warm-up and wake calls. | `scripts/warm_navi_cache.sh`, `scripts/wake_navi.sh` |
| `NAVI_API_TOKEN` | Auth token for Navi's `navi-client`. | `scripts/warm_navi_cache.sh` |
| `CITADEL_PLACEHOLDER_NAMESPACE` | Combined with the CircleCI workspace ID to build a per-build Navi namespace. | Not yet consumed — reserved for a future `warm-up-cache` job (cache warm-up is out of scope for the current release chain; see `docs/agents/cache-warmer.md`). |
| `CODACY_PROJECT_TOKEN` | Coverage upload target, read implicitly by Codacy's own uploader script. | `backend_tests`/`jasmine` CI jobs |

## Keeping this doc honest

If you add code that reads a new `process.env.*` / `getenv()` value, or wire up a var currently
marked "Reserved, not yet read," update its row here in the same change — this doc is only useful
if it matches what the code actually does.
