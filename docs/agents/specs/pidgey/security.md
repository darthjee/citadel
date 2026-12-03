# Security

Rules for the pidgey module. Mail content can carry recovery links, so a leak or a duplicate has real impact.

## Token

- Read once at boot from `CITADEL_PLACEHOLDER_PIDGEY_TOKEN`; never logged and never part of a thrown message.
- The module never logs the client or the config object.

## HTTPS only

- Any `http://` base URL is rejected at boot, loopback included.
- `allowInsecureHttp` is never set.

## Retries and idempotency

- `retryAmbiguous` is never enabled, so a failure that may have delivered the message is not retried by the client.
- The client's automatic per-call idempotency key is used; callers cannot supply one (out of scope).
- A failure with `possiblySent: true` is reported as a failure; a user-initiated retry may therefore duplicate the email.

## Timeouts

- `CITADEL_PLACEHOLDER_PIDGEY_TIMEOUT_MS` bounds each attempt, not the whole call.
- Worst case with the defaults (10 s per attempt, one retry, 0.5 s wait): about 20.5 s. This matters because the admin recovery email is sent synchronously.

## Redaction

Server text is dropped from every thrown error: it may contain the recipient address, and callers log the `reason` of a failure. Only the code, the status and `possiblySent` are exposed. The `PidgeyError.body` field is never read.

## Reference

- Authentication: https://github.com/darthjee/citadel/blob/main/docs/agents/external/pidgey-nodejs/authentication.md
- Errors and retries: https://github.com/darthjee/citadel/blob/main/docs/agents/external/pidgey-nodejs/errors.md
- Idempotency: https://github.com/darthjee/citadel/blob/main/docs/agents/external/pidgey-nodejs/idempotency.md
- Security architecture: https://github.com/darthjee/citadel/blob/main/docs/agents/architecture/security.md

## Required tests

- an `http://` base URL (including `http://localhost`) fails config validation;
- a thrown send error contains neither the token, nor the recipient address, nor any text of the original error, even when the fake error carries them in message, details, body and cause;
- the config error message names variables, never values;
- the client is built without `allowInsecureHttp` and `retryAmbiguous`.
