# Changes to the mail module

Additions to `backend/src/mail/`. Nothing is moved or renamed. Current code: `mail.tokens.ts`, `mail.config.ts`, `mail.module.ts` (`createMailMethods`), `mail.service.ts`, `mail.method.ts`.

## Method registration

```ts
registerMethod(name: MailMethodName, method: EmailMethod): void
```

- Added to `MailService`; called by `PidgeyModule` in `onModuleInit`.
- Registering a name that is already registered throws `mail: method already registered: <name>`.
- `mail/` never imports `pidgey/`.

## Bootstrap check

`MailService.onApplicationBootstrap()` verifies that `config.method` is registered. If not it throws `mail: configured method is not registered: <name>`, failing boot. Module `onModuleInit` hooks run before any `onApplicationBootstrap`, so `pidgey/` has registered by then.

## Method names

`MAIL_METHOD_NAMES` becomes `['native', 'pidgey'] as const`. It stays the single source of truth for both the config validation and the registry, and `native` stays first (the default).

## Both methods always registered

`native` is built by `createMailMethods` and `pidgey` is registered by `pidgey/`, in every boot state. With email enabled, a per-call `method` override to a registered method that has no client or transporter throws that method's own error, raised inside its `deliver`: `mail: pidgey method is not configured` or `mail: native method is not configured`. `MailService` itself only rejects a name that is not registered, with `mail: unknown method: <name>`. With email disabled any override is skipped like any other send (`{ status: 'skipped', method }`), with no error.

`MailService.registerMethod` itself still throws on a duplicate name. `PidgeyModule.onModuleInit` catches that throw, logs one `error` line (`pidgey method registration failed`, with the reason) and boot continues; `MailService.onApplicationBootstrap()` remains the authority on whether the configured method is registered.

## Per-method SMTP requirements

In `buildMailConfig`, `CITADEL_PLACEHOLDER_EMAIL_HOST`, `_FROM`, `_PORT` and `_TIMEOUT_MS` are required and validated only when email is enabled **and** the configured method is `native`. With `pidgey`:

- no nodemailer transporter is built (`MAIL_TRANSPORT` is `null`);
- `MailConfig` is `{ enabled: true, from: '', transport: null, method: 'pidgey' }`, the same shape as the disabled placeholder apart from `enabled`;
- `NativeEmailMethod` is still registered, holding the `null` transporter. Its `deliver` throws `mail: native method is not configured` when the transporter is `null`, instead of failing on a null dereference.

`createMailTransport` must therefore treat `transport === null` as "no transporter" in the enabled state too, not only when disabled.

## Boot log

The "outbound email enabled" line carries the method, and the SMTP host only for `native`. It never carries the config object.

## Reference

- Mail module docs: https://github.com/darthjee/citadel/blob/main/docs/agents/modules/mail.md
- Code: https://github.com/darthjee/citadel/blob/main/backend/src/mail/mail.service.ts, https://github.com/darthjee/citadel/blob/main/backend/src/mail/mail.config.ts, https://github.com/darthjee/citadel/blob/main/backend/src/mail/mail.module.ts, https://github.com/darthjee/citadel/blob/main/backend/src/mail/mail.tokens.ts
- Epic: https://github.com/darthjee/citadel/issues/53

## Required tests

Until `MAIL_METHOD_NAMES` is widened, specs that need a second method use a fake name or config (with a type cast where needed). The `pidgey` acceptance case below lands with the widening.

Extensions of `mail.config.spec.ts`:

- `pidgey` is accepted with email enabled and no SMTP variables;
- `native` behaves as before (SMTP variables still required);
- an unknown method name is fatal on both the enabled and the disabled paths.

Extensions of `mail.service.spec.ts`:

- `registerMethod` adds a method that `sendEmail` can then use;
- a duplicate registration throws;
- the bootstrap check throws when the configured method is not registered and passes when it is;
- a per-call override to the unconfigured method with email enabled throws that method's own error (`mail: pidgey method is not configured` or `mail: native method is not configured`);
- the same override with email disabled is skipped with no error.
