# Pidgey email provider — feature spec

Adds Pidgey as a second outbound-email method in the backend. Epic: [#53](https://github.com/darthjee/citadel/issues/53); this spec is written by [#54](https://github.com/darthjee/citadel/issues/54). While this folder exists it is the source of truth for the feature (see [specs.md](../../specs.md)).

## Overview

`backend/src/mail/` sends email through the `EmailMethod` seam, with `native` (SMTP through nodemailer) as the only method. This feature adds an always-on `backend/src/pidgey/` module that registers a second method, `pidgey`, backed by the official `pidgey-client` package. The method is chosen with `CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey`; `native` stays the default.

## Scope

In scope:

- the `pidgey/` module (config resolver, `EmailMethod` implementation, failure mapping);
- the small additions to `mail/` (method registration, bootstrap check, method names, per-method SMTP requirements);
- the `pidgey-client` dependency and the Jest configuration it needs;
- `docs/agents/environment-variables.md`, `.env.dev.sample` and the module docs.

Out of scope for the whole epic: caller-supplied idempotency keys, provider fallback, a Pidgey health check, a `from` override, multiple recipients, template changes and tests against a live Pidgey.

## Product decision

Pidgey is an additional `EmailMethod`, not a replacement. Both `native` and `pidgey` are always registered; the configured one is used by default and a per-call `method` can pick the other. Target layout:

```text
backend/src/pidgey/
  pidgey.module.ts
  pidgey.config.ts
  pidgey-email.method.ts
  tests/
```

`pidgey/` registers its method into `MailService` through `MailService.registerMethod(name, method)` in `onModuleInit`. `mail/` never imports `pidgey/`.

## Rejected alternatives

- **An `email` / `smtp-email` / `pidgey` split** of the mail module: needless churn for one extra method.
- **Pidgey as an SMTP relay behind `native`**: hides the provider, loses idempotency and the structured failure codes.
- **Hand-written `fetch` calls**: reimplements retries, idempotency keys and token redaction that `pidgey-client` already provides.
- **A multi-provider token** (one variable shared by several providers): couples unrelated credentials.
- **`mail/` importing the provider**: inverts the dependency; the provider must register itself.

## Backward compatibility

`native` behaves exactly as before: same SMTP variables, same transporter, same `messageId`. Rolling back is only an environment change: set `CITADEL_PLACEHOLDER_EMAIL_METHOD=native` (or leave email disabled). `MAIL_METHOD_NAMES` must not accept `pidgey` in a release that cannot register it, so the name and the module ship together.

## Lifecycle

1. **Boot, email disabled**: no SMTP or `PIDGEY_*` variable is read, whatever the method name (an unknown name is still fatal). Both methods are registered.
2. **Boot, enabled, `native`**: SMTP variables are required and validated; the `PIDGEY_*` variables are not read.
3. **Boot, enabled, `pidgey`**: `PIDGEY_*` variables are required and validated; SMTP variables are not read and no transporter is built. The bootstrap check confirms the method is registered.
4. **Send**: `MailService` resolves `params.method ?? config.method`, then calls the method.
5. **Per-call override**: with email enabled, overriding to the method that is not configured throws `mail: <name> method is not configured`. With email disabled the send is skipped like any other, with no error.
6. **Failure**: a Pidgey failure throws the redacted error described in [pidgey-module.md](pidgey-module.md).

## File index

| File | Covers |
|---|---|
| [mail-changes.md](mail-changes.md) | `MailService.registerMethod`, the bootstrap check, `MAIL_METHOD_NAMES`, per-method SMTP requirements, the "not configured" error |
| [pidgey-module.md](pidgey-module.md) | The `pidgey/` module, its config resolver and variables, the `EmailMethod` implementation, the failure mapping |
| [security.md](security.md) | Token handling, `https` only, error and log redaction, timeouts and retries |
| [tooling.md](tooling.md) | The `pidgey-client` dependency, Jest configuration, Node.js floor |

## Mapping of planned work areas to files

The implementation issues, all sub-issues of #53:

| Work area | File | Issue |
|---|---|---|
| Dependency and Jest configuration | [tooling.md](tooling.md) | [#58](https://github.com/darthjee/citadel/issues/58) |
| `registerMethod`, bootstrap check, SMTP requirements | [mail-changes.md](mail-changes.md) | [#59](https://github.com/darthjee/citadel/issues/59) |
| `MAIL_METHOD_NAMES` widening | [mail-changes.md](mail-changes.md) | [#62](https://github.com/darthjee/citadel/issues/62) |
| Config resolver | [pidgey-module.md](pidgey-module.md) | [#60](https://github.com/darthjee/citadel/issues/60) |
| `EmailMethod`, failure mapping | [pidgey-module.md](pidgey-module.md) | [#61](https://github.com/darthjee/citadel/issues/61) |
| `PidgeyModule` wiring, boot-state matrix | [pidgey-module.md](pidgey-module.md) | [#62](https://github.com/darthjee/citadel/issues/62) |
| Redaction, `https`, timeouts and retries | [security.md](security.md) | [#60](https://github.com/darthjee/citadel/issues/60), [#61](https://github.com/darthjee/citadel/issues/61), [#62](https://github.com/darthjee/citadel/issues/62) |
| Environment variable docs, `.env.dev.sample`, module docs | [pidgey-module.md](pidgey-module.md) | [#63](https://github.com/darthjee/citadel/issues/63) |

Order: [#58](https://github.com/darthjee/citadel/issues/58) and [#59](https://github.com/darthjee/citadel/issues/59) have no blockers; [#60](https://github.com/darthjee/citadel/issues/60) and [#61](https://github.com/darthjee/citadel/issues/61) come after [#58](https://github.com/darthjee/citadel/issues/58); [#62](https://github.com/darthjee/citadel/issues/62) comes after [#59](https://github.com/darthjee/citadel/issues/59), [#60](https://github.com/darthjee/citadel/issues/60) and [#61](https://github.com/darthjee/citadel/issues/61); [#63](https://github.com/darthjee/citadel/issues/63) comes last. Only [#62](https://github.com/darthjee/citadel/issues/62) widens `MAIL_METHOD_NAMES`, so no release accepts `pidgey` without being able to register it. The wrap-up (#56) waits for all of them.

## Reference

- Epic: https://github.com/darthjee/citadel/issues/53
- Spec issue: https://github.com/darthjee/citadel/issues/54
- Client guide: https://github.com/darthjee/citadel/blob/main/docs/agents/external/pidgey-nodejs/README.md (the guide links to a `pidgey-api` guide that is not in the repository; this spec relies on the client guide only)
- Mail module: https://github.com/darthjee/citadel/blob/main/docs/agents/modules/mail.md

## Required tests

The boot-state matrix (enabled x method), in the `mail` and `pidgey` config specs and `app.module.spec.ts`:

- disabled with `native`, and disabled with `pidgey`: boot with no SMTP and no `PIDGEY_*` variables set;
- enabled, `native`: boots with SMTP variables only;
- enabled, `pidgey`: boots with `PIDGEY_*` variables only;
- enabled with either method and its variables missing: boot fails naming them;
- unknown method name: boot fails in both enabled and disabled states.
