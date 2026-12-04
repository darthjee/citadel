# Issue: Pidgey: mail module method registration and per-method SMTP requirements

## Description
Prepare `backend/src/mail/` to receive a second email method: method registration, a bootstrap check and per-method SMTP requirements. Nothing is moved or renamed.

Context: `MailService` sends email through the `EmailMethod` seam (`deliver(message)`), with `native` (SMTP through nodemailer) as the only method, selected by `CITADEL_PLACEHOLDER_EMAIL_METHOD`. A new `backend/src/pidgey/` module will later register a `pidgey` method from outside `mail/`. `mail/` never imports `pidgey/`.

Part of #53.

## Spec
[mail-changes.md](https://github.com/darthjee/citadel/blob/main/docs/agents/specs/pidgey/mail-changes.md) (all sections except "Method names")

## Expected Behavior
- `MailService.registerMethod(name: MailMethodName, method: EmailMethod): void` exists. Registering an already registered name throws `mail: method already registered: <name>`.
- `MailService.onApplicationBootstrap()` throws `mail: configured method is not registered: <name>` when the configured method is not in the registry.
- `CITADEL_PLACEHOLDER_EMAIL_HOST`, `_FROM`, `_PORT` and `_TIMEOUT_MS` are required and validated only when email is enabled and the configured method is `native`. For another method the config is `{ enabled: true, from: '', transport: null, method }` and no nodemailer transporter is built (`MAIL_TRANSPORT` is `null`, in the enabled state too).
- `NativeEmailMethod` stays registered while holding a `null` transporter, and its `deliver` then throws `mail: native method is not configured`.
- With email enabled, a per-call override to a registered but unconfigured method throws `mail: <name> method is not configured`. With email disabled the send is skipped (`{ status: 'skipped', method }`) with no error.
- The "outbound email enabled" boot log line carries the method, and the SMTP host only for `native`. It never carries the config object.
- `createMailTransport` decides "enabled" from `config.enabled` alone. Today it logs "outbound email disabled" whenever `transport` is `null`. Once this change lands, email enabled with no transport (a non-`native` method) logs "outbound email enabled" with the method and no host, and returns `null`. The "outbound email disabled" line is emitted only when email is disabled.
- `native` behaves exactly as before.
- **`MAIL_METHOD_NAMES` is not widened here.** It stays `['native']`, so no release built from this issue accepts `CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey`. The widening ships together with the module in the wiring issue.

## Required tests
Because `pidgey` is not yet an accepted name, specs that need a second method use a fake name or config (with a type cast where needed). The config spec case "`pidgey` is accepted with email enabled and no SMTP variables" lands with the name widening, in the wiring issue.

Extensions of `mail.config.spec.ts`:
- `native` behaves as before (SMTP variables still required);
- an unknown method name is fatal on both the enabled and the disabled paths.

Extensions of `mail.service.spec.ts`:
- `registerMethod` adds a method that `sendEmail` can then use;
- a duplicate registration throws;
- the bootstrap check throws when the configured method is not registered and passes when it is;
- a per-call override to the unconfigured method with email enabled throws `mail: <name> method is not configured`;
- the same override with email disabled is skipped with no error.

Extension of `mail.method.spec.ts`:
- `NativeEmailMethod` built with a `null` transporter: `deliver` throws `mail: native method is not configured` without dereferencing the transporter.

New `mail/tests/mail.module.spec.ts` (`createMailTransport` gets exported from `mail.module.ts` for this), covering the three boot states:
- email disabled: logs "outbound email disabled" and returns `null`;
- email enabled with `native`: logs "outbound email enabled" with `method` and `host` and returns a built transporter;
- email enabled with another method (fake config, cast): logs "outbound email enabled" with `method` and no `host`, and returns `null`;
- no case ever logs the config object or the SMTP password.

## Design decisions
- **"Not configured" is owned by each method, not by `MailService`.** `NativeEmailMethod.deliver` throws `mail: native method is not configured` when its transporter is `null`, which is the spec's `mail: <name> method is not configured` for `native`. `MailService` adds no per-method configuration check. The error goes through the normal `#send` failure path, so it is logged as `mail send failed` and rethrown. `mail/` stays unaware of how any method is configured.
- **`registerMethod` takes `MailMethodName`** (per the spec), not `string`. Until the names list is widened, the only valid name (`native`) is always pre-registered, so in this issue every legitimate call is a duplicate. Specs register a fake name with a type cast.
- **`registerMethod` is not locked after bootstrap.** It is meant to be called from a module's `onModuleInit`, and its JSDoc says so. No runtime guard is added: the registry is reachable only through DI, and a lock would be extra state with no current caller to protect against.
- **The bootstrap check runs in every boot state**, email enabled or disabled. A configured method that is not registered is a wiring bug either way. In practice it cannot fire in this issue (`config.method` is validated against `['native']`, and `native` is always registered), so only the spec exercises it, through a fake config.
- **Order of checks in `MailService` is unchanged.** Unknown method (`mail: unknown method: <name>`, enabled or disabled) comes first, then the disabled short-circuit, then the header guards, then `deliver`.

## Backward compatibility
- A `native` deployment behaves the same: the same SMTP variables are required, the same transporter is built, and the same delivery and errors occur.
- The only observable change on `native` is additive: the "outbound email enabled" boot line gains a `method` field next to `host`.
- `MailConfig`'s shape is unchanged. Only its JSDoc changes, because `transport` can now be `null` while `enabled` is true.

## Documentation
Same PR:
- Update the JSDoc on `MailConfig`, the `MAIL_TRANSPORT` token, `createMailTransport`, `createMailMethods` and `NativeEmailMethod`. They currently say "`null` only when disabled" or "only ever constructed with a non-null transporter".
- Update `docs/agents/modules/mail.md`: **Send methods** (`registerMethod`, the bootstrap check, per-method SMTP requirements, "not configured"), **Logging** (boot line with method; host only for `native`) and **Testing** (new spec cases, including `mail.module.spec.ts`).

## Out of Scope
Widening `MAIL_METHOD_NAMES`, the `pidgey/` module and the `pidgey-client` dependency.

## Blocked by
None.

## Owner
`backend`

A change to a spec decision updates the spec (`docs/agents/specs/pidgey/`) in the same PR.
