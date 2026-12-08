# Document the env vars
Add rows to the "Backend application runtime" table in `docs/agents/environment-variables.md` for the six new variables (five retentions plus `CITADEL_PLACEHOLDER_AUTH_CLEANUP_CRON`). Each row is **Consumed**, optional, states its default, and gives `backend/src/auth/auth-cleanup.service.ts` as the source. Mention that the recovery-request and authorization-request retentions are never shorter than their rate-limit windows, and that `off` disables the cron. Leave `.env.dev.sample` unchanged: all of them are optional and the defaults suit development.

## Files to Change
- `docs/agents/environment-variables.md`: six new rows.
