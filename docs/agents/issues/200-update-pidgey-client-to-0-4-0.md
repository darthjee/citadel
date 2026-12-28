# Issue: Update pidgey-client to 0.4.0

## Description

Update the backend's `pidgey-client` dependency from `0.2.0` to `0.4.0`, the latest release. The version is pinned exactly in `backend/package.json` and locked in `backend/yarn.lock`.

Changes in `0.4.0` compared with `0.2.0`, from the published packages:

- Every request sends `User-Agent: pidgey-client-node/<version>`.
- A new optional `application` client option (`name/version`) is sent before the library product in `User-Agent`.
- `possiblySent` is now `true` for any `500` and for any `5xx` answer without the Pidgey error envelope.
- The `/v1` types, the engine requirement (Node.js 22.12+) and the dependencies are unchanged.

## Problem

The backend is pinned to `pidgey-client` `0.2.0`, so it does not have the client identification and the `possiblySent` handling of the latest release.

## Expected Behavior

Email sending through Pidgey keeps working as before, now with `pidgey-client` `0.4.0`.

## Solution

- Set `pidgey-client` to exactly `0.4.0` in `backend/package.json` and update `backend/yarn.lock`, running the package manager through `docker-compose`.
- Update the expected `VERSION` in `backend/tests/pidgey/pidgey-client.spec.ts`.
- Update the pinned version in `docs/agents/modules/pidgey.md`.

## Scope

In scope: the version bump, its spec and its documentation.

Out of scope:

- Setting the `application` option. This project is a template with no fixed application name to send, and the option can be added later.
- Refreshing the client guide in `docs/agents/external/pidgey-nodejs/`, which already describes `application` and the `User-Agent` header.

## Alternatives considered

- **Set `application` in this issue:** rejected for the reason above.
- **Use a version range (`^0.4.0`):** rejected, the dependency stays pinned exactly.

## Backward compatibility

No change to the application's configuration, environment variables or API usage, so no source change under `backend/src/pidgey/` is expected.

## Edge cases

Some `5xx` failures that used to be logged as `possiblySent false` are now logged as `possiblySent true`. The application only includes the flag in the failure message and takes no decision from it.

## Testing

Run the backend tests, lint and build through `docker-compose`. The smoke spec confirms the package loads under Jest; the existing Pidgey specs cover the method, config and module.

## Performance and security

No expected impact on load or latency. The `User-Agent` header reveals only the library name and version to the configured Pidgey server.

## Benefits

- Pidgey can log which client library and version sent each request.
- Ambiguous `5xx` failures are no longer reported as certainly not sent.
