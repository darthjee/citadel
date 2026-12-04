# `.env.dev.sample`
Add the Pidgey variables so a developer can switch methods locally, without changing the default.

Below `CITADEL_PLACEHOLDER_EMAIL_METHOD=native` (which stays as is), add:

```text
# Pidgey email method: read only when CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey
CITADEL_PLACEHOLDER_PIDGEY_BASE_URL=
CITADEL_PLACEHOLDER_PIDGEY_TOKEN=
CITADEL_PLACEHOLDER_PIDGEY_TIMEOUT_MS=10000
CITADEL_PLACEHOLDER_PIDGEY_MAX_RETRIES=1
```

Leave `BASE_URL` and `TOKEN` empty: no real or realistic-looking values.

## Files to Change
- `.env.dev.sample`: the four variables and a one-line comment.
