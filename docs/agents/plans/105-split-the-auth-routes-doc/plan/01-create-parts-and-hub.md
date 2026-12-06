# Create the parts and rewrite the hub

Move the text of `docs/agents/backend/routes/auth.md` into four new parts and turn the original file into the hub. Cut and paste only: no rewording, merging or dropping.

**Parts** (under `docs/agents/backend/routes/auth/`). Each part starts with an H1, then a single back-link line, `Part of [Auth routes](../auth.md).`, then the moved text:

1. `classic-endpoints.md`: H1 `# Auth routes — Classic endpoints`. Original lines 19–152, the seven `### POST|DELETE /auth/...` sections, promoted to `##`.
2. `device-authorization-endpoints.md`: H1 `# Auth routes — Device-authorization endpoints`. Original lines 153–226, the five `/auth/authorization-requests...` sections, promoted to `##`.
3. `shared-behavior.md`: the original `## Shared behavior` becomes the H1 (`# Shared behavior`), and its `### Gate 401` / `### Error codes` / `### Cache policy` become `##`.
4. `access-token-cookie.md`: the original `## Access token cookie` becomes the H1, and anything under it moves up one level.

Endpoint H1s are new titles, because the original groups those sections only under `## Endpoints`, which stays in the hub. Keep them short and in the `# Routes — Auth` style.

**Relative links inside moved text** gain one `../`:
- error-codes rows: `admin.md` → `../admin.md`;
- cache policy: `../../architecture/caching.md` → `../../../architecture/caching.md`.

Grep every part for `](` and fix any other relative link the same way.

**Hub** (`docs/agents/backend/routes/auth.md`), in this order:
1. `# Routes — Auth` and the 16-line intro, unchanged.
2. `## Endpoints`, then two summary lines in the `docs/agents/summary.md` style: one for `auth/classic-endpoints.md` (login, register, refresh, logoff, status, recover, reset-password) and one for `auth/device-authorization-endpoints.md` (create, poll, mine, authorize, deny).
3. A short `## Shared behavior and cookie` list (or equivalent) with one summary line each for `auth/shared-behavior.md` (gate `401`, error codes, cache policy) and `auth/access-token-cookie.md`.
4. `## Source files`, unchanged.

## Files to Change
- `docs/agents/backend/routes/auth.md`: becomes the hub.
- `docs/agents/backend/routes/auth/classic-endpoints.md`: new.
- `docs/agents/backend/routes/auth/device-authorization-endpoints.md`: new.
- `docs/agents/backend/routes/auth/shared-behavior.md`: new.
- `docs/agents/backend/routes/auth/access-token-cookie.md`: new.
