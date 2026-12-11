## Description

`pidgey-client` was bumped to `0.2.0` (#136). Its `client.send()` now accepts an optional `integration` field: the slug of one of the API token's linked integrations to send through. Without it, Pidgey sends through the usable integration with the lowest id.

The backend does not use it yet. `PidgeySendPayload` in `backend/src/pidgey/pidgey-email.method.ts` only carries `to`, `subject`, `text` and `html`, and `PidgeyConfig` in `backend/src/pidgey/pidgey.config.ts` has no integration setting. This issue starts wiring the slug through so the backend can choose the sender.

## Context

- `integration` is an optional string. A malformed slug is rejected by Pidgey with `VALIDATION_FAILED` (400); a slug the token is not linked to is rejected with `UNKNOWN_INTEGRATION` (422), which the client never retries.
- A Pidgey server that predates the field ignores it and uses the lowest-id integration.
- `integration` is a per-`send` message field, not a `PidgeyClient` constructor option, so `buildPidgeyClientOptions` does not change.

## Solution

Add one optional, deployment-level setting and forward it on every Pidgey send.

- New optional env var `CITADEL_PLACEHOLDER_PIDGEY_INTEGRATION`, read into `PidgeyConfig` (`integration: string | null`) by `buildPidgeyConfig`. Trimmed; blank counts as unset (like the other `PIDGEY_*` variables). Read only when emails are enabled and the method is `pidgey`; otherwise ignored.
- `PidgeyEmailMethod` receives the slug (second constructor argument, wired in `PidgeyModule`) and adds `integration` to `PidgeySendPayload` **only when it is set**. When unset, the payload is exactly what it is today.
- Update the docs: `docs/agents/environment-variables.md` (new variable), `docs/agents/modules/pidgey.md` (the `pidgey-client` pin is now `0.2.0`, and the new setting).

## Scope boundaries

In scope: the env var, config parsing, forwarding the slug in the send payload, specs, docs.

Out of scope:

- A per-message or per-template integration. `MailService`, `SendEmailParams`, `EmailMethodMessage` and the templates stay unchanged; it can be a follow-up if different email types need different senders.
- Local validation of the slug's format. Pidgey is the only validator (the client library says so, and the slug rules are not documented in this repo); an invalid value surfaces as `VALIDATION_FAILED` at send time.
- Checking at boot that the slug exists for the token (there is no Pidgey endpoint for that).

## Alternatives considered

- **Per-message field on `EmailMethodMessage`:** more flexible, but it touches `MailService`, its params and the templates for a need nobody has yet. `from` is already deliberately not forwarded because Pidgey decides the sender, so the integration is naturally a deployment concern.
- **Both (env default, per-message override):** same extra surface as the previous one, so deferred.
- **Pass it as a `PidgeyClient` option:** not possible, the client only takes it per `send`.
- **Validate the slug format at boot:** rejected, see scope.

## Backward compatibility

None broken. Unset/blank means the field is omitted from the payload, so Pidgey keeps picking the lowest-id integration exactly as before. Deployments need no change. A Pidgey server that predates the field ignores it.

## Testing strategy

- `pidgey.config.spec.ts`: the slug is `null` when unset or blank, trimmed when set, not read when email is disabled or the method is not `pidgey`, and the config stays frozen.
- `pidgey-email.method.spec.ts`: the payload includes `integration` when set and has no `integration` key at all when `null`; `from` is still not forwarded.
- `pidgey.module.spec.ts`: the method is built with the configured slug; `buildPidgeyClientOptions` still returns exactly `{ token, baseUrl, timeoutMs, maxRetries }`.
- `UNKNOWN_INTEGRATION` and `VALIDATION_FAILED` already pass through the existing redacted failure message (the code is code-shaped), so a misconfigured slug is diagnosable from the log. A spec asserts that for `UNKNOWN_INTEGRATION`.
- All commands run through `docker-compose`.

## Performance & security considerations

- No extra request or latency: one more string in the existing payload.
- The slug is an identifier, not a secret, but it still follows the module's rules: it is never part of a log line or error message beyond the already-redacted code, and the config object stays unlogged.
- Because it picks the sending identity, only operators control it (env var); no request input can reach it.
