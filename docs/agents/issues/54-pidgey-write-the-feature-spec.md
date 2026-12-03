# Issue: Pidgey: write the feature spec

## Description
First step of epic #53 (add Pidgey as a second email provider in the backend). Write the feature spec that the following issues build against.

### Context

`backend/src/mail/` already sends email through the `EmailMethod` seam, with `native` (SMTP) as the only method. The epic adds an always-on `backend/src/pidgey/` module that supplies a second method, `pidgey`, backed by `pidgey-client` (see `docs/agents/external/pidgey-nodejs/README.md`).

### Owner

`architect`

## Expected Behavior
- `docs/agents/specs/pidgey/` exists, with a `README.md` (overview, scope, product decision, file index, mapping of sub-issues to files) plus files split by concern.
- Every file ends with a Reference section (external sources by GitHub web URL) and a Required tests section.
- The feature is listed under Active specs in `docs/agents/specs.md`.
- The spec fixes the signatures and records these decisions:
  - `pidgey/` registers its method through a new `MailService.registerMethod(name, method)` in `onModuleInit`; duplicates throw; `MailService` checks at bootstrap that the configured method is registered; `mail/` never imports `pidgey/`.
  - `pidgey` is added to `MAIL_METHOD_NAMES`; `native` stays the default. Both names are always registered; using the unconfigured one with email enabled throws `mail: <name> method is not configured`.
  - SMTP variables are required only when the configured method is `native`.
  - `CITADEL_PLACEHOLDER_PIDGEY_BASE_URL` and `_TOKEN` (required), `_TIMEOUT_MS` (default `10000`) and `_MAX_RETRIES` (`0` to `5`, default `1`) are read only when email is enabled and the method is `pidgey`. Any `http://` base URL is rejected; `retryAmbiguous` and `allowInsecureHttp` are never enabled.
  - `from` is dropped under `pidgey`; no `messageId` is returned; a replayed result counts as sent.
  - Failures throw `mail: pidgey send failed: <code> (status <statusCode>, possiblySent <bool>)` (status omitted without an HTTP response, code `UNKNOWN` for other errors), carrying no message, details, body or cause from the original.
  - `pidgey-client` is pinned to `0.1.0`, imported only inside `pidgey/`, and `jest.config.mjs` must transform it (ESM-only package, Jest runs as CommonJS).
  - Node.js 22.12 or later is required; confirm it for the CircleCI image.

## Solution
### Spec layout

| File | Covers |
|---|---|
| `README.md` | Overview, scope, product decision, rejected alternatives, file index, mapping of work areas to files |
| `mail-changes.md` | `MailService.registerMethod`, the bootstrap check, `MAIL_METHOD_NAMES`, per-method SMTP requirements, the "not configured" error |
| `pidgey-module.md` | The `pidgey/` module, its config resolver and variables, the `EmailMethod` implementation, the failure mapping |
| `security.md` | Token handling, `https` only, error and log redaction, timeouts and retries |
| `tooling.md` | The `pidgey-client` dependency, Jest configuration, Node.js floor |

- **Signatures only, no `code_sample/` folder.** The feature is small, and specs describe decisions, not code.
- **Mapping.** The implementation issues do not exist yet, so `README.md` maps planned work areas to files. #55 adds the issue numbers when it creates them.

### Content the spec must also cover

- **Backward compatibility:** a dedicated section stating that `native` behaves exactly as before and that switching back is only an env change (`CITADEL_PLACEHOLDER_EMAIL_METHOD=native`, or email disabled).
- **Edge case:** a per-call `method` override while email is disabled is skipped like any other send, with no "not configured" error.
- **Required tests:** each file's Required tests section lists the cases decided in #53 for its concern.
- **Rejected alternatives** from #53 are recorded in `README.md`: the `email`/`smtp-email`/`pidgey` split, Pidgey as an SMTP relay, hand-written `fetch` calls, a multi-provider token and `mail/` importing the provider.

### Checks done while writing the spec

- **CircleCI Node version.** Confirm the CircleCI image runs Node.js 22.12 or later. If it does not, open an `infra` issue under #53 that blocks the dependency, and record it in `tooling.md`.
- **Pidgey API guide.** The vendored client guide links to `../pidgey-api/`, which is not in the repository. The spec relies only on the client guide and notes the gap in its Reference sections.

### Out of Scope

Any code change. Caller-supplied idempotency keys, provider fallback, a Pidgey health check, `from` override, multiple recipients, template changes and live-Pidgey tests are out of the whole epic.
