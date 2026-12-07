# Document the limit and env vars

**`docs/agents/environment-variables.md`.** Add two rows next to the other abuse-guard variables. Both are **Consumed**, optional, with source `backend/src/auth/password-recovery-abuse-guard.service.ts`.
- `CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_LIMIT`: requests allowed per IP and, separately, per email inside the window. Defaults to `5`.
- `CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_WINDOW_MS`: the sliding window, in milliseconds. Defaults to `900000` (15 minutes).

**`docs/agents/backend/routes/auth/classic-endpoints.md`.** In the `POST /auth/recover.json` section, add a paragraph on rate limiting:
- requests are counted per client IP and per normalized email inside a sliding window;
- over the limit, the endpoint still answers `200 { sent: true }` but mints no token, sends no email and records no row;
- the check runs for every email before the user lookup, so it reveals nothing about whether the account exists;
- link the two env vars.

**`docs/agents/architecture/backend/owned-tables.md`.** List the new `auth_password_recovery_requests` table next to `auth_account_edit_lockouts`. Also check `docs/agents/backend/routes/auth.md` and update it if it mentions the abuse-guard tables.

## Files to Change
- `docs/agents/environment-variables.md` — two new env var rows.
- `docs/agents/backend/routes/auth/classic-endpoints.md` — rate-limiting paragraph for `recover.json`.
- `docs/agents/architecture/backend/owned-tables.md` — list the new table.
- `docs/agents/backend/routes/auth.md` — only if it lists the abuse-guard tables.
